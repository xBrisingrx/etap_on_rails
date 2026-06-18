require_relative "boot"

require "rails"
# Pick the frameworks you want:
require "active_model/railtie"
require "active_job/railtie"
require "active_record/railtie"
require "active_storage/engine"
require "action_controller/railtie"
require "action_mailer/railtie"
# require "action_mailbox/engine"
# require "action_text/engine"
require "action_view/railtie"
# require "action_cable/engine"
require "rails/test_unit/railtie"

# Require the gems listed in Gemfile, including any gems
# you've limited to :test, :development, or :production.
Bundler.require(*Rails.groups)

module EtapOnRails
  class Application < Rails::Application
    # Initialize configuration defaults for originally generated Rails version.
    config.load_defaults 8.1

    # Please, add to the `ignore` list any other `lib` subdirectories that do
    # not contain `.rb` files, or that should not be reloaded or eager loaded.
    config.autoload_lib(ignore: %w[assets tasks])

    # Localización (igual que docs_on_rails)
    config.time_zone = "America/Argentina/Buenos_Aires"
    config.i18n.default_locale = :es

    # Variables de entorno locales desde config/local_env.yml (no versionado).
    # Se cargan antes de evaluar database.yml para poder usar ENV ahí.
    config.before_configuration do
      env_file = Rails.root.join("config", "local_env.yml")
      if File.exist?(env_file)
        YAML.load_file(env_file).each { |key, value| ENV[key.to_s] = value.to_s }
      end
    end

    # Don't generate system test files.
    config.generators.system_tests = nil
  end
end
