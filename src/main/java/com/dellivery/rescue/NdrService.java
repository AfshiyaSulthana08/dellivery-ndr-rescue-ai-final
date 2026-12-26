package com.dellivery.rescue;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.stereotype.Service;
import jakarta.annotation.PostConstruct;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import java.util.stream.Collectors;

@Service
public class NdrService {
    private final ObjectMapper mapper = new ObjectMapper();
    private final List<JsonNode> events = new ArrayList<>();
    private final List<JsonNode> samples = new ArrayList<>();
    private final Map<String, Map<String,Object>> caseStates = new ConcurrentHashMap<>();

    @PostConstruct
    public void load() throws Exception {
        readLines("/data/ndr_events.jsonl", events);
        readLines("/data/sample_conversations.jsonl", samples);
        for (JsonNode e : events) {
            String id = e.path("ndr_id").asText();
            caseStates.put(id, new ConcurrentHashMap<>(Map.of("status","OPEN","action","Pending","updatedAt",System.currentTimeMillis())));
        }
    }
    private void readLines(String path, List<JsonNode> target) throws Exception {
        try (InputStream in = getClass().getResourceAsStream(path)) {
            if (in == null) throw new IllegalStateException("Missing dataset " + path);
            try (BufferedReader br = new BufferedReader(new InputStreamReader(in, StandardCharsets.UTF_8))) {
                String line; while ((line=br.readLine())!=null) if(!line.isBlank()) target.add(mapper.readTree(line));
            }
        }
    }
    public List<Map<String,Object>> list(String q, String reason, String status, int limit) {
        return events.stream().filter(e -> {
            String id=e.path("ndr_id").asText(), awb=e.path("awb").asText();
            String name=e.path("customer").path("name").asText("");
            boolean matches = q==null || q.isBlank() || (id+" "+awb+" "+name).toLowerCase().contains(q.toLowerCase());
            boolean r = reason==null || reason.isBlank() || e.path("reason_code").asText().equals(reason);
            boolean s = status==null || status.isBlank() || caseStates.get(id).get("status").equals(status);
            return matches && r && s;
        }).limit(Math.max(1,Math.min(limit,2000))).map(this::toMap).collect(Collectors.toList());
    }
    public Map<String,Object> toMap(JsonNode e) {
        String id=e.path("ndr_id").asText();
        Map<String,Object> m=new LinkedHashMap<>();
        m.put("ndrId",id); m.put("awb",e.path("awb").asText()); m.put("brand",e.path("brand").asText());
        m.put("reason",e.path("reason_code").asText()); m.put("remark",e.path("courier_remark").asText());
        m.put("attemptNo",e.path("attempt_no").asInt()); m.put("attemptedAt",e.path("attempted_at").asText());
        m.put("paymentMode",e.path("payment_mode").asText()); m.put("codAmount",e.path("cod_amount").asInt());
        m.put("customer",e.path("customer").path("name").asText()); m.put("phone",e.path("customer").path("phone").asText());
        m.put("language",e.path("customer").path("preferred_language").asText("Not specified"));
        m.put("address",e.path("address").path("line1").asText()); m.put("city",e.path("address").path("city").asText());
        m.put("pincode",e.path("address").path("pincode").asText()); m.put("item",e.path("items").isArray() && e.path("items").size()>0 ? e.path("items").get(0).path("name").asText() : "Shipment");
        m.put("status",caseStates.get(id).get("status")); m.put("action",caseStates.get(id).get("action"));
        return m;
    }
    public Map<String,Object> metrics() {
        long total=events.size();
        long rescued=caseStates.values().stream().filter(s -> "RESCUED".equals(s.get("status"))).count();
        long handoff=caseStates.values().stream().filter(s -> "HANDOFF".equals(s.get("status"))).count();
        long rto=caseStates.values().stream().filter(s -> "RTO".equals(s.get("status"))).count();
        Map<String,Long> reasons=events.stream().collect(Collectors.groupingBy(e->e.path("reason_code").asText(),Collectors.counting()));
        return Map.of("total",total,"rescued",rescued,"open",total-rescued-handoff-rto,"handoff",handoff,"rto",rto,"reasons",reasons,"sampleConversations",samples.size());
    }
    public Map<String,Object> update(String id, String status, String action) {
        Map<String,Object> s=caseStates.get(id);
        if(s==null) throw new NoSuchElementException("NDR not found");
        s.put("status",status); s.put("action",action); s.put("updatedAt",System.currentTimeMillis());
        return Map.of("success",true,"ndrId",id,"status",status,"action",action,"demoMode",true);
    }
    public List<Map<String,Object>> recent() {
        return events.stream().limit(12).map(this::toMap).collect(Collectors.toList());
    }
}
