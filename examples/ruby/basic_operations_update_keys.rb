# frozen_string_literal: true

# snippet-start:[update-keys]
require "valkey"

client = Valkey.new(host: "localhost", port: 6379)

begin
  # Set a key-value pair
  client.set("user:1000", "john_doe")
  puts "✓ Key set successfully"

  # Get the value
  value = client.get("user:1000")
  puts "✓ Retrieved value: #{value}"
ensure
  client.close
end
# snippet-end:[update-keys]
