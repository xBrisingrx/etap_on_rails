require "test_helper"

class AssignmentCascadeTest < ActiveSupport::TestCase
  setup do
    @company   = Company.create!(name: "C", d_type: :people)
    @person    = Person.create!(file: 1, name: "Aa", last_name: "Bb", company: @company)
    @profile_a = Profile.create!(name: "PA", code: "1", d_type: :people)
    @profile_b = Profile.create!(name: "PB", code: "2", d_type: :people)
    @category = DocumentCategory.create!(name: "Cat")
    @dni  = Document.create!(name: "DNI", d_type: :people, document_category: @category)
    @exam = Document.create!(name: "Examen", d_type: :people, document_category: @category)
    @lic  = Document.create!(name: "Licencia", d_type: :people, document_category: @category)
    # Perfil A: DNI, Examen   ·   Perfil B: DNI, Licencia
    [[@profile_a, @dni], [@profile_a, @exam], [@profile_b, @dni], [@profile_b, @lic]].each do |pr, doc|
      pr.documents_profiles.create!(document: doc, d_type: :people, start_date: Date.current)
    end
  end

  def active_doc_names
    @person.assignments_documents.actives.map { |a| a.document.name }.sort
  end

  test "asignar un perfil asigna sus documentos" do
    AssignmentsProfile.create!(assignated: @person, profile: @profile_a, start_date: Date.current)
    assert_equal %w[DNI Examen], active_doc_names
  end

  test "agregar un documento al perfil propaga a los asignados" do
    AssignmentsProfile.create!(assignated: @person, profile: @profile_a, start_date: Date.current)
    apto = Document.create!(name: "Apto", d_type: :people, document_category: @category)
    @profile_a.documents_profiles.create!(document: apto, d_type: :people, start_date: Date.current)
    assert_includes active_doc_names, "Apto"
  end

  test "la baja de un perfil preserva los documentos compartidos con otro perfil activo" do
    ap_a = AssignmentsProfile.create!(assignated: @person, profile: @profile_a, start_date: Date.current)
    AssignmentsProfile.create!(assignated: @person, profile: @profile_b, start_date: Date.current)
    ap_a.disable(Date.current)
    # DNI sigue (lo tiene B), Examen baja (solo A), Licencia sigue (B)
    assert_equal %w[DNI Licencia], active_doc_names
  end

  test "la baja de un perfil no toca los documentos custom" do
    ap_a = AssignmentsProfile.create!(assignated: @person, profile: @profile_a, start_date: Date.current)
    @person.assignments_documents.find_by(document: @exam).update!(custom: true)
    ap_a.disable(Date.current)
    assert_includes active_doc_names, "Examen"
  end

  test "no se puede asignar dos veces el mismo perfil activo" do
    AssignmentsProfile.create!(assignated: @person, profile: @profile_a, start_date: Date.current)
    dup = AssignmentsProfile.new(assignated: @person, profile: @profile_a, start_date: Date.current)
    assert_not dup.valid?
  end
end
