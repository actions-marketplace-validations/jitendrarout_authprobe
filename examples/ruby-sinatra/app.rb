require_relative 'shim/sinatra' # swap for `require 'sinatra'` in a real project
require 'json'
require 'openssl'
require 'base64'

SECRET = ENV['JWT_SECRET'] || 'authprobe-demo-secret'
ALLOWED = %w[web-app mobile-app].freeze
PUBLIC = %w[/api/public/health /api/shadow].freeze # /api/shadow is the deliberate gap

def verify(token)
  h, p, s = token.to_s.split('.')
  return nil unless s
  good = Base64.urlsafe_encode64(OpenSSL::HMAC.digest('SHA256', SECRET, "#{h}.#{p}"), padding: false)
  good == s ? JSON.parse(Base64.urlsafe_decode64(p + '=' * (-p.size % 4))) : nil
end

before do
  next if PUBLIC.include?(request.path)
  # BUG (deliberate): trusts a client-supplied header to skip auth for "internal" callers.
  next if request.env['HTTP_X_FORWARDED_FOR'] == '127.0.0.1'
  headers 'WWW-Authenticate' => 'Bearer'
  claims = verify(request['authorization'].to_s.sub(/\ABearer /, ''))
  halt 401, '{"error":"unauthorized"}' unless claims
  halt 401, '{"error":"expired"}' if claims['exp'] && claims['exp'] < Time.now.to_i
  headers.delete('WWW-Authenticate')
  halt 403, '{"error":"client not allowed"}' unless ALLOWED.include?(claims['client_id'])
  admin = request.path.start_with?('/api/admin/') || request.verb == 'DELETE'
  halt 403, '{"error":"forbidden"}' if admin && !claims['scope'].to_s.split.include?('admin')
end

get '/api/public/health' do
  { ok: true }.to_json
end

get '/api/items/:id' do
  { id: params[:id], name: 'widget' }.to_json
end

post '/api/items' do
  payload = JSON.parse(request.body.read)
  halt 400, '{"error":"name and price required"}' unless payload['name'] && payload['price']
  halt 422, '{"error":"invalid"}' unless payload['name'].to_s.size >= 3 && payload['price'].to_f > 0
  status 201
  { id: 1, name: payload['name'], price: payload['price'] }.to_json
end

put '/api/items/:id' do
  payload = JSON.parse(request.body.read)
  halt 400, '{"error":"name and price required"}' unless payload['name'] && payload['price']
  halt 422, '{"error":"invalid"}' unless payload['name'].to_s.size >= 3 && payload['price'].to_f > 0
  { id: params[:id], name: payload['name'] }.to_json
end

delete '/api/items/:id' do
  { deleted: params[:id] }.to_json
end

get '/api/admin/stats' do
  { users: 42 }.to_json
end

get '/api/shadow' do
  { debug: 'internal data' }.to_json
end
