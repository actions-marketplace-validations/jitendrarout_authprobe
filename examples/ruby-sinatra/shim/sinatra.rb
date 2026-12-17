# SHIM, NOT SINATRA: a ~70-line Sinatra-compatible DSL (get/post/put/delete/before/halt/params/request/status)
# on raw TCPServer so the sample can run without RubyGems. authprobe scans app.rb; this file only serves HTTP.
require 'socket'; require 'json'; require 'uri'; require 'stringio'
module Shim
  Halt = Class.new(StandardError) { attr_reader :code, :body; def initialize(c, b = ''); @code = c; @body = b; end }
  Req = Struct.new(:verb, :path, :headers, :raw, :ip) { def body; StringIO.new(raw); end; def env; { 'HTTP_X_FORWARDED_FOR' => headers['x-forwarded-for'] }; end; def [](k); headers[k.to_s.downcase]; end }
  ROUTES = []; BEFORE = []
  class Ctx
    attr_reader :params, :request
    def initialize(req, params); @request = req; @params = params; @status = 200; @headers = {}; end
    def halt(code, body = ''); raise Halt.new(code, body); end
    def status(c = nil); c ? (@status = c) : @status; end
    def headers(h = nil); h ? @headers.merge!(h) : @headers; end
  end
end
def get(p, &b); Shim::ROUTES << ['GET', p, b]; end
def post(p, &b); Shim::ROUTES << ['POST', p, b]; end
def put(p, &b); Shim::ROUTES << ['PUT', p, b]; end
def delete(p, &b); Shim::ROUTES << ['DELETE', p, b]; end
def before(&b); Shim::BEFORE << b; end
at_exit do
  srv = TCPServer.new('127.0.0.1', (ENV['PORT'] || 18109).to_i)
  loop do
    Thread.new(srv.accept) do |s|
      begin
        line = s.gets or next; verb, target, = line.split; hs = {}
        while (l = s.gets) && l != "\r\n"; k, v = l.split(':', 2); hs[k.downcase] = v.to_s.strip; end
        raw = hs['content-length'] ? s.read(hs['content-length'].to_i) : ''
        path = URI(target).path; found = path_hit = nil; vars = {}
        Shim::ROUTES.each do |m, p, b|
          names = []; rx = Regexp.new('\A' + p.gsub(/:(\w+)/) { names << $1; '([^/]+)' } + '\z'); md = rx.match(path) or next
          path_hit = true; next unless m == verb; found = b; vars = names.zip(md.captures).to_h; break
        end
        code, body, out_h = 404, '{"error":"not found"}', {}
        code = 405 if path_hit && !found
        if found
          ctx = Shim::Ctx.new(Shim::Req.new(verb, path, hs, raw.to_s, s.peeraddr[3]), vars)
          begin
            Shim::BEFORE.each { |b| ctx.instance_eval(&b) }
            body = ctx.instance_eval(&found).to_s; code = ctx.status
          rescue Shim::Halt => h
            code = h.code; body = h.body.to_s
          rescue JSON::ParserError
            code = 400; body = '{"error":"malformed JSON"}'
          end
          out_h = ctx.headers
        end
        extra = out_h.map { |k, v| "#{k}: #{v}\r\n" }.join
        s.write "HTTP/1.1 #{code} X\r\nContent-Type: application/json\r\nContent-Length: #{body.bytesize}\r\n#{extra}Connection: close\r\n\r\n#{body}"
      rescue StandardError
      ensure s.close
      end
    end
  end
end
