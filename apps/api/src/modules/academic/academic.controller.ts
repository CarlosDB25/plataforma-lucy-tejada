import { Controller, Get, Param } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser, RequirePermissions, Roles } from '../identity/auth.decorators';
import type { AuthenticatedUser } from '../identity/auth.types';
import { AcademicService } from './academic.service';

@ApiTags('academic')
@Controller('academic')
export class AcademicController {
  constructor(private readonly academic: AcademicService) {}

  @Get('me')
  @ApiOperation({ summary: 'Consulta académica del estudiante o sus acudidos' })
  me(@CurrentUser() user: AuthenticatedUser) {
    return this.academic.me(user);
  }

  @Get('students/:studentId')
  @Roles('ADMIN')
  @RequirePermissions('enrollments:manage')
  @ApiOperation({ summary: 'Consulta académica de un estudiante (administración)' })
  student(@Param('studentId') studentId: string) {
    return this.academic.student(studentId);
  }
}
