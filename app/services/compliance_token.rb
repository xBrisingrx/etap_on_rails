# Token firmado y de vida corta que viaja dentro del QR.
#
# No lleva el DNI ni el dominio: sólo el tipo y el id, firmados. Así el link
# público no es adivinable ni enumerable, y caduca solo.
#
# Se usa un MessageVerifier propio (en lugar de Rails.application.message_verifier)
# para poder pedir url_safe: la salida va en el path de la URL y el Base64
# estándar incluiría "/" y "+".
class ComplianceToken
  TTL = 5.minutes

  PURPOSE = :compliance_check
  KEY = "compliance_qr"

  MODELS = { "Person" => Person, "Vehicle" => Vehicle }.freeze

  class << self
    def generate(record, ttl: TTL)
      verifier.generate({ "type" => record.class.name, "id" => record.id },
                        expires_in: ttl, purpose: PURPOSE)
    end

    # Registro activo, o nil si el token es inválido, caducó, o el registro no
    # existe / fue dado de baja.
    def resolve(token)
      payload = verifier.verified(token.to_s, purpose: PURPOSE)
      return nil if payload.blank?

      model = MODELS[payload["type"]]
      model&.actives&.find_by(id: payload["id"])
    end

    def ttl_seconds = TTL.to_i

    private

    def verifier
      @verifier ||= ActiveSupport::MessageVerifier.new(
        Rails.application.key_generator.generate_key(KEY),
        digest: "SHA256",
        serializer: JSON,
        url_safe: true
      )
    end
  end
end
