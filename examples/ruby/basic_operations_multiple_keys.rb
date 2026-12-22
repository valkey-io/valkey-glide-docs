# frozen_string_literal: true

require "valkey"

client = Valkey.new(host: "localhost", port: 6379)

begin
  # snippet-start:[multiple-keys]
  # Set multiple keys at once
  client.mapped_mset("user:1001" => "alice", "user:1002" => "bob", "user:1003" => "charlie")
  puts "✓ Multiple keys set"

  # Get multiple keys at once
  values = client.mget("user:1001", "user:1002", "user:1003")
  puts "✓ Retrieved values: #{values}"
  # snippet-end:[multiple-keys]

  # snippet-start:[remove-keys]
  deleted_count = client.del("user:1001", "user:1002", "user:1003")
  puts "✓ Deleted #{deleted_count} keys"
  # snippet-end:[remove-keys]
ensure
  client.close
end
