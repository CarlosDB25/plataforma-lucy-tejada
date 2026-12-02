import { Controller, Get, Param } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Public } from '../identity/auth.decorators';
import { CatalogService } from './catalog.service';

@ApiTags('public')
@Controller('public/programs')
export class CatalogController {
  constructor(private readonly catalog: CatalogService) {}

  @Public()
  @Get()
  @ApiOperation({ summary: 'Listar programas formativos activos' })
  programs() {
    return this.catalog.listPrograms();
  }

  @Public()
  @Get(':programId/groups')
  @ApiOperation({ summary: 'Listar grupos con cupo de un programa' })
  groups(@Param('programId') programId: string) {
    return this.catalog.listGroups(programId);
  }
}
