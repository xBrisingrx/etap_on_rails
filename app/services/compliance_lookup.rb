# Resuelve lo que tipea el portero (DNI o dominio) a registros activos.
#
# Devuelve una colección y no un único registro a propósito: los índices de
# people.dni y vehicles.domain no son únicos y hay duplicados reales en la
# base, así que la vista tiene que poder desambiguar.
#
# La búsqueda es exacta (no parcial): es un control de acceso, no un buscador.
class ComplianceLookup
  LIMIT = 20

  def initialize(query)
    @query = query.to_s.strip
  end

  def results
    return [] if @query.blank?

    (people + vehicles).first(LIMIT)
  end

  private

  # DNI tal como lo tipean: puede venir con puntos o espacios.
  def dni = @query.gsub(/[^0-9]/, "")

  # Dominio sin espacios ni guiones. La collation de la base es
  # case-insensitive, el upcase es por prolijidad.
  def domain = @query.gsub(/[^a-zA-Z0-9]/, "").upcase

  def people
    return [] if dni.blank?

    Person.actives.where(dni: dni).order(:last_name, :name).to_a
  end

  def vehicles
    return [] if domain.blank?

    Vehicle.actives.where(domain: domain).order(:code).to_a
  end
end
