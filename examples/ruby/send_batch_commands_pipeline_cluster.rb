# frozen_string_literal: true

# snippet-start:[pipeline-cluster]
require "valkey"

# Initialize cluster client
nodes = [{ host: "localhost", port: 7000 }]
client = Valkey.new(nodes: nodes, cluster_mode: true)

# Create pipeline spanning multiple slots
results = client.pipelined do |pipe|
  pipe.set("page:home:views", "100")
  pipe.incrby("page:home:views", 25)
  pipe.get("page:home:views")
  pipe.lpush("recent:logins", "user1")
  pipe.lpush("recent:logins", "user2")
  pipe.lrange("recent:logins", 0, 1)
end

puts "Pipeline Cluster Results: #{results.inspect}"
# Pipeline Cluster Results: ["OK", 125, "125", 1, 2, ["user2", "user1"]]
# snippet-end:[pipeline-cluster]

client.close
abort "Unexpected cluster pipeline results: #{results.inspect}" unless results == ["OK", 125, "125", 1, 2, ["user2", "user1"]]
