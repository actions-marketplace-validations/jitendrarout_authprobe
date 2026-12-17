Rails.application.routes.draw do
  get '/rails/ping', to: 'x#y'
  post 'rails/items'
  resources :photos
end
