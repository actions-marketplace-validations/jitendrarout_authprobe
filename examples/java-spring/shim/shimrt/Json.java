package shimrt;
import java.util.*;
/** Minimal JSON reader/writer used only by the sample shim. */
public final class Json {
    private final String s; private int i;
    private Json(String s) { this.s = s; }
    public static Object parse(String text) { Json j = new Json(text); Object v = j.value(); j.ws(); if (j.i != j.s.length()) throw new IllegalArgumentException("trailing"); return v; }
    private void ws() { while (i < s.length() && Character.isWhitespace(s.charAt(i))) i++; }
    private Object value() {
        ws(); if (i >= s.length()) throw new IllegalArgumentException("eof");
        char c = s.charAt(i);
        if (c == '{') { i++; Map<String,Object> m = new LinkedHashMap<>(); ws(); if (s.charAt(i) == '}') { i++; return m; }
            while (true) { ws(); String k = str(); ws(); expect(':'); m.put(k, value()); ws(); if (s.charAt(i) == ',') { i++; continue; } expect('}'); return m; } }
        if (c == '[') { i++; List<Object> l = new ArrayList<>(); ws(); if (s.charAt(i) == ']') { i++; return l; }
            while (true) { l.add(value()); ws(); if (s.charAt(i) == ',') { i++; continue; } expect(']'); return l; } }
        if (c == '"') return str();
        if (s.startsWith("true", i)) { i += 4; return true; }
        if (s.startsWith("false", i)) { i += 5; return false; }
        if (s.startsWith("null", i)) { i += 4; return null; }
        int st = i; while (i < s.length() && "+-0123456789.eE".indexOf(s.charAt(i)) >= 0) i++;
        if (st == i) throw new IllegalArgumentException("bad json"); return Double.parseDouble(s.substring(st, i));
    }
    private void expect(char c) { if (i >= s.length() || s.charAt(i) != c) throw new IllegalArgumentException("expected " + c); i++; }
    private String str() { expect('"'); StringBuilder b = new StringBuilder();
        while (s.charAt(i) != '"') { char c = s.charAt(i++); if (c == '\\') { char e = s.charAt(i++); b.append(e == 'n' ? '\n' : e == 't' ? '\t' : e == 'u' ? (char) Integer.parseInt(s.substring(i, i += 4), 16) : e); } else b.append(c); }
        i++; return b.toString(); }
    public static String write(Object o) {
        if (o == null) return "null"; if (o instanceof Number || o instanceof Boolean) return o.toString();
        if (o instanceof Map) { StringBuilder b = new StringBuilder("{"); boolean f = true; for (Map.Entry<?,?> e : ((Map<?,?>) o).entrySet()) { if (!f) b.append(','); f = false; b.append(write(String.valueOf(e.getKey()))).append(':').append(write(e.getValue())); } return b.append('}').toString(); }
        String t = o.toString(); StringBuilder b = new StringBuilder("\""); for (char c : t.toCharArray()) { if (c == '"' || c == '\\') b.append('\\'); b.append(c); } return b.append('"').toString();
    }
}
