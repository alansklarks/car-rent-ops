package com.example.carrental.service;
import com.example.carrental.config.AppPaths;
import com.example.carrental.dto.VehicleDtos.DocumentDto;
import com.example.carrental.entity.*;
import com.example.carrental.exception.ApiException;
import com.example.carrental.repository.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import java.io.IOException;
import java.nio.file.*;
import java.time.LocalDate;
import java.util.*;

@Service
@Transactional(readOnly = true)
public class DocumentService {
    private static final long MAX_BYTES = 10L*1024*1024;
    private static final Set<String> ALLOWED_EXT = Set.of("pdf","jpg","jpeg","png","webp");
    private final AppPaths paths;
    private final CustomerDocumentRepository customerDocs;
    private final VehicleDocumentRepository vehicleDocs;
    private final VehicleImageRepository vehicleImages;
    private final CustomerService customers;
    private final VehicleService vehicles;
    private final AuditService audit;

    public DocumentService(AppPaths paths, CustomerDocumentRepository customerDocs, VehicleDocumentRepository vehicleDocs,
                           VehicleImageRepository vehicleImages, CustomerService customers, VehicleService vehicles, AuditService audit){
        this.paths=paths; this.customerDocs=customerDocs; this.vehicleDocs=vehicleDocs; this.vehicleImages=vehicleImages;
        this.customers=customers; this.vehicles=vehicles; this.audit=audit;
    }

    @Transactional
    public DocumentDto uploadCustomerDocument(Long customerId, MultipartFile file, String type, LocalDate expirationDate, String notes){
        Customer c=customers.require(customerId);
        Path stored=store(file,"customers/"+customerId);
        CustomerDocument d=new CustomerDocument(); d.customer=c; d.documentType=type==null?"OTHER":type.toUpperCase();
        d.filePath=stored.toString(); d.expirationDate=expirationDate; d.notes=notes; customerDocs.save(d);
        if("IDENTITY".equals(d.documentType)) c.identityDocumentPath=stored.toString();
        if("DRIVING_LICENSE".equals(d.documentType)) c.drivingLicenseDocumentPath=stored.toString();
        audit.log("UPLOAD","CustomerDocument",d.id,d.documentType);
        return toDto(d);
    }
    @Transactional
    public DocumentDto uploadVehicleDocument(Long vehicleId, MultipartFile file, String type, LocalDate expirationDate, String notes){
        Vehicle v=vehicles.require(vehicleId);
        Path stored=store(file,"vehicles/"+vehicleId);
        VehicleDocument d=new VehicleDocument(); d.vehicle=v; d.documentType=type==null?"OTHER":type.toUpperCase();
        d.filePath=stored.toString(); d.expirationDate=expirationDate; d.notes=notes; vehicleDocs.save(d);
        audit.log("UPLOAD","VehicleDocument",d.id,d.documentType);
        return toDto(d);
    }
    @Transactional
    public Map<String,Object> uploadVehiclePhoto(Long vehicleId, MultipartFile file, boolean primary){
        Vehicle v=vehicles.require(vehicleId);
        Path stored=store(file,"vehicles/"+vehicleId+"/photos");
        VehicleImage img=new VehicleImage(); img.vehicle=v; img.filePath=stored.toString(); img.primaryImage=primary; vehicleImages.save(img);
        audit.log("UPLOAD","VehicleImage",img.id,stored.getFileName().toString());
        return Map.of("id",img.id,"filePath",stored.toString(),"fileName",stored.getFileName().toString(),"primaryImage",img.primaryImage);
    }
    @Transactional
    public Map<String,Object> uploadRentalPhoto(Long rentalId, MultipartFile file, String kind){
        Path stored=store(file,"rentals/"+rentalId);
        audit.log("UPLOAD_PHOTO","Rental",rentalId,kind+" "+stored.getFileName());
        return Map.of("filePath",stored.toString(),"fileName",stored.getFileName().toString());
    }

    public List<DocumentDto> customerDocuments(Long customerId){ customers.require(customerId); return customerDocs.findByCustomerIdOrderByCreatedAtDesc(customerId).stream().map(this::toDto).toList(); }
    public List<DocumentDto> vehicleDocuments(Long vehicleId){ vehicles.require(vehicleId); return vehicleDocs.findByVehicleIdOrderByCreatedAtDesc(vehicleId).stream().map(this::toDto).toList(); }
    public List<Map<String,Object>> vehiclePhotos(Long vehicleId){ vehicles.require(vehicleId); return vehicleImages.findByVehicleIdOrderByCreatedAtAsc(vehicleId).stream().map(i->Map.<String,Object>of("id",i.id,"filePath",i.filePath,"fileName",Path.of(i.filePath).getFileName().toString(),"primaryImage",i.primaryImage)).toList(); }

    /** Serves a stored document by relative stored path, with traversal protection. */
    public Path resolveStoredFile(String storedPath){
        Path p=Path.of(storedPath);
        Path normalized = p.isAbsolute()? p.normalize() : paths.documentsDir().resolve(p).normalize();
        // Stored paths are absolute under documentsDir (or data root). Ensure inside data root.
        Path root=paths.root().toAbsolutePath().normalize();
        Path cand=normalized.toAbsolutePath().normalize();
        if(!cand.startsWith(root)) throw ApiException.badRequest("Invalid document path");
        if(!Files.exists(cand)) throw ApiException.notFound("Document file",storedPath);
        return cand;
    }
    public Path resolveById(String kind, Long id){
        if("customer".equals(kind)){ CustomerDocument d=customerDocs.findById(id).orElseThrow(()->ApiException.notFound("Customer document",id)); return resolveStoredFile(d.filePath); }
        if("vehicle".equals(kind)){ VehicleDocument d=vehicleDocs.findById(id).orElseThrow(()->ApiException.notFound("Vehicle document",id)); return resolveStoredFile(d.filePath); }
        if("vehicle-photo".equals(kind)){ VehicleImage d=vehicleImages.findById(id).orElseThrow(()->ApiException.notFound("Vehicle photo",id)); return resolveStoredFile(d.filePath); }
        throw ApiException.badRequest("Unknown document kind: "+kind);
    }

    private Path store(MultipartFile file, String subDir){
        if(file==null||file.isEmpty()) throw ApiException.badRequest("File is required");
        if(file.getSize()>MAX_BYTES) throw ApiException.badRequest("File exceeds 10 MB limit");
        String original=file.getOriginalFilename()==null?"upload":Path.of(file.getOriginalFilename()).getFileName().toString();
        String ext="";
        int dot=original.lastIndexOf('.');
        if(dot>=0) ext=original.substring(dot+1).toLowerCase(Locale.ROOT);
        if(!ALLOWED_EXT.contains(ext)) throw ApiException.badRequest("File type not allowed: ."+ext+" (allowed: pdf, jpg, jpeg, png, webp)");
        String safe=original.replaceAll("[^A-Za-z0-9._-]","_");
        String unique=System.currentTimeMillis()+"-"+safe;
        try{
            Path dir=paths.documentsDir().resolve(subDir); Files.createDirectories(dir);
            Path target=dir.resolve(unique).normalize();
            if(!target.startsWith(paths.documentsDir().toAbsolutePath().normalize())) throw ApiException.badRequest("Invalid file path");
            file.transferTo(target.toFile());
            return target;
        }catch(IOException e){ throw new ApiException("UPLOAD_FAILED","Failed to store file: "+e.getMessage()); }
    }

    public DocumentDto toDto(CustomerDocument d){ return new DocumentDto(d.id,null,d.customer.id,d.documentType,Path.of(d.filePath).getFileName().toString(),d.expirationDate,d.notes,d.createdAt); }
    public DocumentDto toDto(VehicleDocument d){ return new DocumentDto(d.id,d.vehicle.id,null,d.documentType,Path.of(d.filePath).getFileName().toString(),d.expirationDate,d.notes,d.createdAt); }
}
