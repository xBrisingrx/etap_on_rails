Rails.application.routes.draw do
  resource :session
  resources :passwords, param: :token

  get "up" => "rails/health#show", as: :rails_health_check

  namespace :api do
    namespace :v1 do
      get    "me",      to: "sessions#me"
      post   "session", to: "sessions#create"
      delete "session", to: "sessions#destroy"

      # Recursos con baja lógica: `enable` reactiva un registro inactivo.
      concern :activable do
        member { patch :enable }
      end

      resources :companies, concerns: :activable
      resources :people, concerns: :activable do
        resources :activity_histories, only: %i[index]
      end
      resources :profiles, concerns: :activable do
        # Documentos del perfil (se gestionan desde la vista del perfil).
        resources :documents_profiles, only: %i[index create destroy]
      end
      resources :documents, concerns: :activable
      resources :users,     concerns: :activable

      # Catálogos de vehículos
      resources :vehicle_types,     concerns: :activable
      resources :vehicle_brands,    concerns: :activable
      resources :vehicle_locations, concerns: :activable
      resources :vehicle_models,    concerns: :activable

      resources :vehicles, concerns: :activable do
        member do
          delete "images/:image_id", action: :delete_image, as: :image
        end
        resources :activity_histories, only: %i[index]
      end

      # Asignaciones (perfiles y documentos a personas/vehículos)
      resources :assignments_profiles, only: %i[index create destroy] do
        member { patch :reactivate }
      end
      resources :assignments_documents, only: %i[index create destroy] do
        resources :document_renovations, only: %i[index create destroy]
      end

      # Catálogos de documentos
      resources :document_categories, concerns: :activable
      resources :expiration_types,    concerns: :activable

      # Aseguradoras: flota de vehículos + pólizas (documento de Seguro).
      resources :aseguradoras, concerns: :activable do
        collection do
          get "fleet_pool", action: :fleet_pool
        end
        member do
          get   "vehicles", action: :vehicles
          patch "vehicles", action: :set_vehicles
        end
        resources :polizas, only: %i[index create destroy]
      end

      # Motivos de alta/baja de personas/vehículos
      resources :activity_reasons, concerns: :activable do
        # Documentos que exige el motivo para cerrar la baja.
        resources :activity_reason_documents, only: %i[index create destroy]
      end

      # Calendario de vencimientos
      resources :expirations, only: %i[index] do
        collection do
          get :summary
          get :resources
          get :news
        end
      end

      # Registro de eventos (auditoría), sólo lectura.
      resources :events, only: %i[index show]

      # Carga en lote de vencimientos (Patente y otros documentos marcados).
      resources :renovation_batches, only: %i[index create destroy] do
        collection do
          get :documents
          get :targets
        end
      end

      # Control de acceso (QR de aptitud). `lookup` va antes que :token para
      # que no se lo coma la ruta con comodín.
      get "compliance/lookup", to: "compliance#lookup"
      get "compliance/:token", to: "compliance#show"

      # Reportes descargables (Excel).
      get "reports/matriz", to: "reports#matriz"
    end
  end

  root "home#index"

  get "*path", to: "home#index", constraints: ->(req) {
    !req.path.starts_with?("/api/") &&
      !req.path.starts_with?("/rails/") &&
      !req.path.starts_with?("/vite-dev/") &&
      !req.path.starts_with?("/up")
  }
end
