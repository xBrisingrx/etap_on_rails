require "pagy"

Pagy::DEFAULT[:limit] = 20
Pagy::DEFAULT[:size]  = 7

require "pagy/extras/headers"
require "pagy/extras/metadata"
