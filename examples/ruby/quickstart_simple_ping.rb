# frozen_string_literal: true

# snippet-start:[simple-ping]
require "valkey"

begin
  # Create the client
  client = Valkey.new(host: "localhost", port: 6379)

  # Test the connection
  response = client.ping

  # Valkey responds with PONG
  puts "Connected! Server responded: #{response}"
rescue StandardError => e
  puts "Connection failed: #{e.message}"
ensure
  client&.close
end
# snippet-end:[simple-ping]
