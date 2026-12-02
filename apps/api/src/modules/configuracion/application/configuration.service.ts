import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { BranchInput, CompanyInput } from '../dto/configuration.schemas';
import { ConfigurationRepository } from '../infrastructure/configuration.repository';
@Injectable()
export class ConfigurationService {
  constructor(private readonly repository: ConfigurationRepository) {}
  companies() {
    return this.repository.companies();
  }
  branches(id: number) {
    return this.repository.branches(id);
  }
  async saveCompany(x: CompanyInput, user: number) {
    return {
      id: await this.repository.save(
        'empresa',
        {
          id: x.id,
          codigo: x.codigo,
          ruc: x.ruc,
          razon_social: x.razonSocial,
          nombre_comercial: x.nombreComercial,
          direccion_fiscal: x.direccionFiscal,
          ubigeo: x.ubigeo,
          telefono: x.telefono,
          email: x.email,
          porcentaje_igv: x.porcentajeIgv,
          precios_incluyen_igv: x.preciosIncluyenIgv,
        },
        user,
        randomUUID(),
      ),
    };
  }
  async saveBranch(x: BranchInput, user: number) {
    return {
      id: await this.repository.save(
        'sucursal',
        {
          id: x.id,
          empresa_id: x.empresaId,
          codigo: x.codigo,
          nombre: x.nombre,
          direccion: x.direccion,
          ubigeo: x.ubigeo,
          es_principal: x.esPrincipal,
          activo: x.activo,
        },
        user,
        randomUUID(),
      ),
    };
  }
}
