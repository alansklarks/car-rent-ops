package com.example.carrental.service;
import org.apache.poi.ss.usermodel.*;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.springframework.stereotype.Service;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.*;

@Service
public class ExportService {

    public byte[] toCsv(List<Map<String,Object>> rows){
        if(rows.isEmpty()) return new byte[0];
        LinkedHashSet<String> headers=new LinkedHashSet<>();
        rows.forEach(r->headers.addAll(r.keySet()));
        StringBuilder sb=new StringBuilder();
        sb.append(String.join(",", headers)).append("\n");
        for(var row:rows){
            List<String> cells=new ArrayList<>();
            for(String h:headers){ Object v=row.get(h); cells.add(csvEscape(v==null?"":String.valueOf(v))); }
            sb.append(String.join(",",cells)).append("\n");
        }
        return sb.toString().getBytes(StandardCharsets.UTF_8);
    }

    public byte[] toExcel(String sheetName, List<Map<String,Object>> rows){
        try{
            Workbook wb=new XSSFWorkbook();
            Sheet sheet=wb.createSheet(sheetName==null||sheetName.isBlank()?"Report":sheetName.substring(0,Math.min(31,sheetName.length())));
            if(rows.isEmpty()){ sheet.createRow(0); }
            else{
                LinkedHashSet<String> headers=new LinkedHashSet<>();
                rows.forEach(r->headers.addAll(r.keySet()));
                List<String> cols=new ArrayList<>(headers);
                Row head=sheet.createRow(0);
                Font bold=wb.createFont(); bold.setBold(true);
                CellStyle style=wb.createCellStyle(); style.setFont(bold);
                for(int i=0;i<cols.size();i++){ Cell c=head.createCell(i); c.setCellValue(cols.get(i)); c.setCellStyle(style); sheet.autoSizeColumn(i); }
                int rIdx=1;
                for(var row:rows){ Row r=sheet.createRow(rIdx++); for(int i=0;i<cols.size();i++){ Object v=row.get(cols.get(i)); r.createCell(i).setCellValue(v==null?"":String.valueOf(v)); } }
            }
            ByteArrayOutputStream out=new ByteArrayOutputStream(); wb.write(out); wb.close(); return out.toByteArray();
        }catch(IOException e){ throw new IllegalStateException(e); }
    }

    private String csvEscape(String v){
        if(v.contains(",")||v.contains("\"")||v.contains("\n")) return "\""+v.replace("\"","\"\"")+"\"";
        return v;
    }
}
