# frozen_string_literal: true

# snippet-start:[pipeline-standalone]
require "valkey"

# Initialize client
client = Valkey.new(host: "localhost", port: 6379)

# Create non-atomic pipeline using pipelined
first_value = nil
results = client.pipelined do |pipe|
  pipe.set("temp:key1", "value1")
  pipe.set("temp:key2", "value2")
  first_value = pipe.get("temp:key1")
  pipe.get("temp:key2")
end

puts "Pipeline Results: #{results.inspect}"
# Pipeline Results: ["OK", "OK", "value1", "value2"]
puts first_value.value # value1
# snippet-end:[pipeline-standalone]

client.close
abort "Unexpected pipeline results: #{results.inspect}" unless results == ["OK", "OK", "value1", "value2"]
