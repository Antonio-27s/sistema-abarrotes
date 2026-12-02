import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { CustomerInput } from '../dto/customer.schemas';
import { CustomersRepository } from '../infrastructure/customers.repository';
@Injectable()
export class CustomersService {
  constructor(private readonly repository: CustomersRepository) {}
  search(q: string) {
    return this.repository.search(q.trim());
  }
  save(x: CustomerInput, user: number) {
    return this.repository.save(
      {
        codigo: x.code,
        tipo_documento_codigo: x.documentType,
        numero_documento: x.documentNumber,
        nombres: x.firstNames,
        apellido_paterno: x.lastName,
        apellido_materno: x.secondLastName,
        razon_social: x.businessName,
        direccion: x.address,
        telefono: x.phone,
        email: x.email,
      },
      user,
      randomUUID(),
    );
  }
}
