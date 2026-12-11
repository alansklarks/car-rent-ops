package com.example.carrental.service;
import com.example.carrental.dto.MaintenanceDtos.*;
import com.example.carrental.entity.AdditionalService;
import com.example.carrental.exception.ApiException;
import com.example.carrental.repository.AdditionalServiceRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.util.List;

@Service
@Transactional(readOnly = true)
public class AdditionalServiceCatalogService {
    private final AdditionalServiceRepository repo;
    private final AuditService audit;
    public AdditionalServiceCatalogService(AdditionalServiceRepository repo, AuditService audit){this.repo=repo;this.audit=audit;}
    public List<ServiceDto> list(){ return repo.findAll().stream().map(this::toDto).toList(); }
    public List<ServiceDto> active(){ return repo.findByActiveTrueOrderByNameAsc().stream().map(this::toDto).toList(); }
    @Transactional public ServiceDto create(ServiceRequest r){
        if(repo.existsByNameIgnoreCase(r.name())) throw ApiException.conflict("Service already exists: "+r.name());
        AdditionalService s=new AdditionalService(); s.name=r.name(); s.description=r.description(); s.price=r.price(); s.active=r.active()==null||r.active();
        repo.save(s); audit.log("CREATE","AdditionalService",s.id,s.name); return toDto(s);
    }
    @Transactional public ServiceDto update(Long id, ServiceRequest r){
        AdditionalService s=require(id);
        if(!s.name.equalsIgnoreCase(r.name())&&repo.existsByNameIgnoreCase(r.name())) throw ApiException.conflict("Service already exists: "+r.name());
        s.name=r.name(); s.description=r.description(); s.price=r.price(); if(r.active()!=null) s.active=r.active();
        repo.save(s); audit.log("UPDATE","AdditionalService",s.id,s.name); return toDto(s);
    }
    @Transactional public void delete(Long id){ AdditionalService s=require(id); repo.delete(s); audit.log("DELETE","AdditionalService",id,s.name); }
    public AdditionalService require(Long id){ return repo.findById(id).orElseThrow(()->ApiException.notFound("Additional service",id)); }
    public ServiceDto toDto(AdditionalService s){ return new ServiceDto(s.id,s.name,s.description,s.price,s.active); }
}
