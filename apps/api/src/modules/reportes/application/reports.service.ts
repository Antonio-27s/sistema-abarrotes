import { Injectable } from '@nestjs/common';
import type { ReportQuery } from '../dto/reports.schemas';
import { ReportsRepository } from '../infrastructure/reports.repository';
@Injectable()
export class ReportsService {
  constructor(private readonly repository: ReportsRepository) {}
  dashboard(query: ReportQuery) {
    return this.repository.dashboard(query);
  }
}
