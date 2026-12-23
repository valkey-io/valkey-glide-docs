# frozen_string_literal: true

require "valkey"

# snippet-start:[connection-configuration]
# Setting up connection configuration
client = Valkey.new(
  host: "localhost",
  port: 6379,
  # Request timeout (seconds)
  timeout: 5.0,
  # TLS configuration (if needed)
  ssl: false,
  # Database selection (0-15 for Redis/Valkey)
  db: 0
)
# snippet-end:[connection-configuration]

begin
  response = client.ping
ensure
  client.close
end

abort "Expected PONG, got #{response.inspect}" unless response == "PONG"
