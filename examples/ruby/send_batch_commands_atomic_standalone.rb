# frozen_string_literal: true

# snippet-start:[atomic-batch-standalone]
require "valkey"

# Initialize client
client = Valkey.new(host: "localhost", port: 6379)

# Create an atomic transaction using multi
results = client.multi do |tx|
  tx.set("account:source", "100")
  tx.set("account:dest", "0")
  tx.incrby("account:dest", 50)
  tx.decrby("account:source", 50)
  tx.get("account:source")
end

puts "Atomic Transaction Results: #{results.inspect}"
# Atomic Transaction Results: ["OK", "OK", 50, 50, "50"]
# snippet-end:[atomic-batch-standalone]

client.close
abort "Unexpected transaction results: #{results.inspect}" unless results == ["OK", "OK", 50, 50, "50"]
