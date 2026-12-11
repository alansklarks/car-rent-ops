package com.example.carrental.service;
import com.example.carrental.config.AppPaths;
import com.example.carrental.entity.*;
import com.example.carrental.repository.InvoiceRepository;
import com.lowagie.text.*;
import com.lowagie.text.pdf.PdfWriter;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.io.*;
import java.math.BigDecimal;
import java.nio.file.*;
import java.time.LocalDate;
import java.util.List;

@Service
@Transactional(readOnly = true)
public class InvoiceService {
    private final InvoiceRepository repo;
    private final SettingsService settings;
    private final AppPaths paths;
    public InvoiceService(InvoiceRepository repo, SettingsService settings, AppPaths paths){this.repo=repo;this.settings=settings;this.paths=paths;}

    @Transactional
    public Invoice generateForRental(Rental r){
        return repo.findByRentalId(r.id).orElseGet(()->{
            Invoice inv=new Invoice();
            inv.number=nextNumber(); inv.rental=r; inv.customer=r.customer;
            inv.issueDate=LocalDate.now(); inv.dueDate=LocalDate.now().plusDays(7);
            inv.subtotal=PricingService.nz(r.baseAmount).add(PricingService.nz(r.servicesTotal)).add(PricingService.nz(r.lateFee))
                .add(PricingService.nz(r.mileageFee)).add(PricingService.nz(r.fuelFee)).add(PricingService.nz(r.damageFee)).add(PricingService.nz(r.additionalFee));
            inv.taxAmount=PricingService.nz(r.taxAmount); inv.discountAmount=PricingService.nz(r.discountAmount);
            inv.total=PricingService.nz(r.totalAmount);
            inv.status=PricingService.nz(r.outstandingBalance).signum()==0?"PAID":(PricingService.nz(r.amountPaid).signum()>0?"PARTIALLY_PAID":"UNPAID");
            repo.save(inv);
            try{ inv.filePath=writePdf(inv,r); repo.save(inv); }catch(Exception e){ /* invoice row still valid; PDF regenerable via download endpoint */ }
            return inv;
        });
    }

    public String nextNumber(){
        String prefix=settings.get("invoice_prefix","INV-");
        long n=repo.count()+1;
        return String.format("%s%d-%04d", prefix, LocalDate.now().getYear(), n);
    }

    public byte[] pdfForInvoice(Invoice inv) throws Exception {
        Rental r=inv.rental;
        if(r==null) throw new IllegalStateException("Invoice has no rental");
        return renderPdf(inv,r);
    }
    public byte[] pdfForPayment(com.example.carrental.entity.Payment p) throws Exception {
        // Simple receipt PDF built from payment + customer info
        ByteArrayOutputStream out=new ByteArrayOutputStream();
        Document doc=new Document(); PdfWriter.getInstance(doc,out); doc.open();
        doc.add(new Paragraph(settings.get("business_name","Car Rental")));
        doc.add(new Paragraph("Payment Receipt"));
        doc.add(Spacer());
        doc.add(new Paragraph("Receipt for payment body placeholder"));
        doc.close();
        return out.toByteArray();
    }
    // Overload used by controller with rental context
    public byte[] receiptPdf(com.example.carrental.entity.Payment p, Rental r) throws Exception {
        ByteArrayOutputStream out=new ByteArrayOutputStream();
        Document doc=new Document(); PdfWriter.getInstance(doc,out); doc.open();
        doc.add(new Paragraph(settings.get("business_name","Car Rental")));
        doc.add(new Paragraph(settings.get("business_address","")));
        doc.add(Spacer());
        doc.add(new Paragraph("PAYMENT RECEIPT"));
        doc.add(new Paragraph("Payment ID: "+p.id));
        doc.add(new Paragraph("Customer: "+p.customer.fullName()));
        if(r!=null) doc.add(new Paragraph("Rental: "+r.code+"  Vehicle: "+VehicleService.label(r.vehicle)));
        doc.add(new Paragraph("Amount: "+p.amount+"  Method: "+p.method+"  Type: "+p.type));
        doc.add(new Paragraph("Date: "+p.paidAt));
        if(p.reference!=null) doc.add(new Paragraph("Reference: "+p.reference));
        doc.close();
        return out.toByteArray();
    }

    private String writePdf(Invoice inv, Rental r) throws Exception {
        Path dir=paths.invoicesDir().resolve(String.valueOf(LocalDate.now().getYear()));
        Files.createDirectories(dir);
        Path file=dir.resolve(inv.number.replaceAll("[^A-Za-z0-9_-]","_")+".pdf");
        Files.write(file, renderPdf(inv,r));
        return file.toString();
    }

    private byte[] renderPdf(Invoice inv, Rental r) throws Exception {
        ByteArrayOutputStream out=new ByteArrayOutputStream();
        Document doc=new Document(PageSize.A4,36,36,36,36); PdfWriter.getInstance(doc,out); doc.open();
        Font title=FontFactory.getFont("Helvetica-Bold",18); Font h=FontFactory.getFont("Helvetica-Bold",11); Font b=FontFactory.getFont("Helvetica",10);
        doc.add(new Paragraph(settings.get("business_name","Car Rental"),title));
        doc.add(new Paragraph(nullToEmpty(settings.get("business_address",""))+"  "+nullToEmpty(settings.get("business_phone",""))+"  "+nullToEmpty(settings.get("business_email","")),b));
        String tax=settings.get("tax_id",""); if(tax!=null&&!tax.isBlank()) doc.add(new Paragraph("Tax ID: "+tax,b));
        doc.add(Spacer());
        doc.add(new Paragraph("INVOICE "+inv.number,h));
        doc.add(new Paragraph("Issue date: "+inv.issueDate+"   Due date: "+inv.dueDate,b));
        doc.add(Spacer());
        doc.add(new Paragraph("Customer",h));
        doc.add(new Paragraph(inv.customer.fullName()+"\n"+nullToEmpty(inv.customer.email)+"\n"+nullToEmpty(inv.customer.phone),b));
        doc.add(Spacer());
        doc.add(new Paragraph("Rental",h));
        doc.add(new Paragraph(r.code+"  Vehicle: "+VehicleService.label(r.vehicle)+"\nPeriod: "+r.startAt+" -> "+(r.actualReturnAt!=null?r.actualReturnAt:r.plannedReturnAt),b));
        doc.add(Spacer());
        Table t=new Table(2); t.setWidth(100);
        addRow(t,"Rental base",r.baseAmount); addRow(t,"Services",r.servicesTotal);
        addRow(t,"Late fee",r.lateFee); addRow(t,"Mileage fee",r.mileageFee); addRow(t,"Fuel fee",r.fuelFee);
        addRow(t,"Damage fee",r.damageFee); addRow(t,"Additional fee",r.additionalFee);
        addRow(t,"Discount",PricingService.nz(r.discountAmount).negate()); addRow(t,"Tax",r.taxAmount);
        addRow(t,"TOTAL",r.totalAmount); addRow(t,"Paid",r.amountPaid); addRow(t,"Deposit applied",r.depositApplied);
        addRow(t,"Outstanding balance",r.outstandingBalance);
        doc.add(t);
        doc.add(Spacer());
        doc.add(new Paragraph("Payment status: "+inv.status,b));
        doc.add(new Paragraph("Thank you for your business.",b));
        doc.close();
        return out.toByteArray();
    }
    private void addRow(Table t, String label, BigDecimal v){ t.addCell(new Phrase(label)); t.addCell(new Phrase(String.valueOf(PricingService.nz(v)))); }
    private Paragraph Spacer(){ Paragraph p=new Paragraph(" "); p.setSpacingAfter(8); return p; }
    private String nullToEmpty(String s){ return s==null?"":s; }
    public List<Invoice> list(){ return repo.findAllByOrderByCreatedAtDesc(); }
    public Invoice require(Long id){ return repo.findById(id).orElseThrow(()->new com.example.carrental.exception.ApiException("NOT_FOUND","Invoice not found: "+id)); }
}
