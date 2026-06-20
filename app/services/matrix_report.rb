# Genera la matriz de vencimientos como Excel: filas = personas/vehículos,
# columnas = documentos (que vencen), celdas = fecha del último vencimiento.
#
# Colores (igual que el legacy docs_on_rails):
#   rojo    → vencido o sin cargar
#   naranja → vence en ≤ 15 días
#   amarillo→ vence en ≤ 30 días
#   verde   → vence en > 30 días
#   blanco  → el documento no está asignado a ese registro
#
# Sin N+1: arma toda la matriz con 3 queries (documentos, asignaciones,
# renovaciones) y resuelve cada celda en memoria.
class MatrixReport
  GREEN  = "32CD32"
  YELLOW = "FFFF00"
  ORANGE = "FF4500"
  RED    = "FF0000"
  WHITE  = "FFFFFF"
  TITLE_BG = "4BE9FF"

  NOT_LOADED = :not_loaded # asignado pero sin vencimiento/renovación cargada
  LOADED     = :loaded      # doc que no vence, asignado y cargado

  # Configuración por tipo de asignado: modelo, orden, includes y columnas fijas.
  CONFIGS = {
    "Person" => {
      model: "Person",
      d_type: :people,
      slug: "personas",
      title: "Matriz de vencimientos · Personas",
      order: :file,
      includes: nil,
      fixed: [["LEGAJO", :file], ["APELLIDO/S, NOMBRE/S", :fullname]]
    },
    "Vehicle" => {
      model: "Vehicle",
      d_type: :vehicles,
      slug: "vehiculos",
      title: "Matriz de vencimientos · Vehículos",
      order: :code,
      includes: :company,
      fixed: [["INT", :code], ["DOMINIO", :domain], ["EMPRESA", ->(v) { v.company&.name }]]
    }
  }.freeze

  def initialize(assignated_type, document_ids: nil, start_date: nil, end_date: nil, include_non_expiring: false)
    @type = assignated_type
    @config = CONFIGS.fetch(@type) { raise ArgumentError, "Tipo de reporte inválido: #{@type}" }
    @document_ids = document_ids.presence
    @start_date = parse_date(start_date)
    @end_date = parse_date(end_date)
    @date_filter = @start_date.present? || @end_date.present?
    @include_non_expiring = ActiveModel::Type::Boolean.new.cast(include_non_expiring)
  end

  def filename
    "vencimientos_#{@config[:slug]}.xlsx"
  end

  # xlsx como string binario.
  def to_xlsx
    package.to_stream.read
  end

  private

  # [[id, name, expires], ...] de los documentos del tipo (columnas). Por defecto
  # sólo los que vencen; con include_non_expiring se suman los que no vencen.
  def documents
    @documents ||= begin
      scope = Document.actives.where(d_type: @config[:d_type])
      scope = scope.expire unless @include_non_expiring
      scope = scope.where(id: @document_ids) if @document_ids
      scope.order(:name).pluck(:id, :name, :expires)
    end
  end

  def document_ids = documents.map(&:first)

  def document_names = documents.map { |_id, name, _exp| name }

  # { document_id => bool } para saber si cada columna corresponde a un doc que vence.
  def expires_by_id
    @expires_by_id ||= documents.to_h { |id, _name, exp| [id, exp] }
  end

  def records
    scope = @config[:model].constantize.actives.order(@config[:order])
    scope = scope.includes(@config[:includes]) if @config[:includes]
    scope
  end

  # { [assignated_id, document_id] => assignments_document_id }
  def assignment_index
    @assignment_index ||= AssignmentsDocument.actives
                                             .where(assignated_type: @type, document_id: document_ids)
                                             .pluck(:assignated_id, :document_id, :id)
                                             .each_with_object({}) { |(aid, did, id), h| h[[aid, did]] = id }
  end

  # { assignments_document_id => fecha de expiración más reciente (Date) | nil si la
  #   renovación existe pero no tiene fecha }. La ausencia de clave = sin renovación.
  # Con filtro de fechas sólo se consideran las renovaciones cuyo vencimiento cae
  # dentro del rango [start_date, end_date] (cualquiera de los bordes es opcional).
  def latest_expirations
    @latest_expirations ||= begin
      acc = {}
      scope = DocumentRenovation.actives.where(assignments_document_id: assignment_index.values)
      scope = scope.where(expiration_date: @start_date..) if @start_date
      scope = scope.where(expiration_date: ..@end_date) if @end_date
      scope.pluck(:assignments_document_id, :expiration_date)
           .each do |ad_id, exp|
        if acc.key?(ad_id)
          acc[ad_id] = exp if exp && (acc[ad_id].nil? || exp > acc[ad_id])
        else
          acc[ad_id] = exp
        end
      end
      acc
    end
  end

  # Set de assignments_document_id que tienen al menos una renovación cargada
  # (sin importar la fecha): sirve para los documentos que no vencen.
  def loaded_index
    @loaded_index ||= DocumentRenovation.actives
                                        .where(assignments_document_id: assignment_index.values)
                                        .distinct
                                        .pluck(:assignments_document_id)
                                        .to_set
  end

  # Valor de una celda: Date, LOADED, NOT_LOADED, o nil (no asignado).
  # - Documento que NO vence: sólo importa si está cargado (LOADED / NOT_LOADED).
  # - Documento que vence: la fecha del último vencimiento; con filtro de fechas,
  #   si no hay ninguno dentro del rango la celda queda vacía (nil).
  def cell(record_id, document_id)
    ad_id = assignment_index[[record_id, document_id]]
    return nil if ad_id.nil?

    return loaded_index.include?(ad_id) ? LOADED : NOT_LOADED unless expires_by_id[document_id]

    exp = latest_expirations[ad_id]
    return exp if exp

    @date_filter ? nil : NOT_LOADED
  end

  # Filas con al menos un documento asignado (se omiten registros sin columnas).
  def rows
    @rows ||= records.filter_map do |record|
      cells = document_ids.map { |did| cell(record.id, did) }
      next if cells.all?(&:nil?)

      { fixed: @config[:fixed].map { |(_label, attr)| attr.respond_to?(:call) ? attr.call(record) : record.public_send(attr) },
        cells: cells }
    end
  end

  def color_for(value)
    return WHITE if value.nil?
    return RED   if value == NOT_LOADED
    return GREEN if value == LOADED

    diff = (value - Date.current).to_i
    return RED    if diff < 1
    return ORANGE if diff <= 15
    return YELLOW if diff <= 30

    GREEN
  end

  def display(value)
    case value
    when nil        then nil
    when NOT_LOADED then "No cargado"
    when LOADED     then "Cargado"
    else fmt(value)
    end
  end

  def fmt(date) = date.strftime("%d-%m-%y")

  def parse_date(value)
    return nil if value.blank?

    value.is_a?(Date) ? value : Date.parse(value.to_s)
  rescue ArgumentError, TypeError
    nil
  end

  # Título con el rango de fechas aplicado (si lo hay).
  def report_title
    base = @config[:title]
    if @start_date && @end_date
      "#{base} · #{fmt(@start_date)} a #{fmt(@end_date)}"
    elsif @start_date
      "#{base} · desde #{fmt(@start_date)}"
    elsif @end_date
      "#{base} · hasta #{fmt(@end_date)}"
    else
      base
    end
  end

  # Letra de columna (0-based): 0→A, 26→AA.
  def col_letter(index)
    letters = +""
    n = index + 1
    while n.positive?
      n, rem = (n - 1).divmod(26)
      letters.prepend((65 + rem).chr)
    end
    letters
  end

  def package
    headers = @config[:fixed].map(&:first) + document_names
    total_cols = headers.size

    Axlsx::Package.new do |pkg|
      pkg.workbook.add_worksheet(name: "Vencimientos") do |sheet|
        s = styles(sheet.workbook)

        sheet.add_row [report_title], style: s[:title]
        sheet.merge_cells("A1:#{col_letter(total_cols - 1)}1")
        sheet.add_row headers, style: s[:title]

        # Achica la 1ª columna (LEGAJO/INT): el autoajuste la ensancha por el
        # título mergeado de A1. El resto de columnas queda en auto.
        sheet.column_widths 12

        # Congela las 2 filas de encabezado y las columnas fijas: al hacer
        # scroll se siguen viendo los nombres de columna y la identidad de la fila.
        sheet.sheet_view.pane do |pane|
          pane.state = :frozen
          pane.y_split = 2
          pane.x_split = @config[:fixed].size
          pane.top_left_cell = "#{col_letter(@config[:fixed].size)}3"
          pane.active_pane = :bottom_right
        end

        rows.each do |row|
          values      = row[:fixed] + row[:cells].map { |c| display(c) }
          cell_styles = Array.new(row[:fixed].size, s[:plain]) + row[:cells].map { |c| s[color_for(c)] }
          sheet.add_row values, style: cell_styles
        end
      end
    end
  end

  # Un estilo por color (cacheado), no uno por celda.
  def styles(workbook)
    border = Axlsx::STYLE_THIN_BORDER
    center = { alignment: { horizontal: :center } }
    s = {
      title: workbook.styles.add_style(b: true, sz: 12, bg_color: TITLE_BG, border: border, **center),
      plain: workbook.styles.add_style(border: border, **center)
    }
    [GREEN, YELLOW, ORANGE, RED, WHITE].each do |color|
      s[color] = workbook.styles.add_style(bg_color: color, border: border, **center)
    end
    s
  end
end
