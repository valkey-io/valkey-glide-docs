# frozen_string_literal: true

# snippet-start:[atomic-batch-cluster]
require "valkey"

# Initialize cluster client
nodes = [{ host: "127.0.0.1", port: 7000 }]
client = Valkey.new(nodes: nodes, cluster_mode: true)

# Create an atomic transaction (all keys map to same slot)
visits = nil
results = client.multi do |tx|
  tx.set("user:100:visits", "1")
  visits = tx.incrby("user:100:visits", 5)
  tx.get("user:100:visits")
end

puts "Atomic Cluster Transaction: #{results.inspect}"
# Atomic Cluster Transaction: ["OK", 6, "6"]
puts visits.value # 6
# snippet-end:[atomic-batch-cluster]

abort "Unexpected cluster transaction results: #{results.inspect}" unless results == ["OK", 6, "6"]
abort "Expected the future to hold 6, got #{visits.value.inspect}" unless visits.value == 6

# snippet-start:[atomic-batch-cluster-exception-false]
results = client.multi(exception: false) do |tx|
  tx.set("{batch}:counter", "not-a-number")
  tx.incr("{batch}:counter")
  tx.set("{batch}:other", "saved")
end

results[1].is_a?(Valkey::CommandError) # true
client.get("{batch}:other")            # "saved"
# snippet-end:[atomic-batch-cluster-exception-false]

abort "Expected a CommandError in the second slot, got #{results.inspect}" unless results[1].is_a?(Valkey::CommandError)
abort "Expected the other key to be saved" unless client.get("{batch}:other") == "saved"

client.close
