import {
  Controller, Get, Post, Put, Body, Param, Query, UseGuards, HttpCode, HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { UsersService } from './users.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { PaginationDto } from '../../common/dto/pagination.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';

@ApiTags('Users')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller({ path: 'users', version: '1' })
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Post()
  @Roles(UserRole.GENERAL_MANAGER, UserRole.OPERATIONS_MANAGER, UserRole.HR_MANAGER)
  @ApiOperation({ summary: 'Create a new employee' })
  async create(@Body() dto: CreateUserDto, @CurrentUser('id') createdBy: string) {
    const user = await this.usersService.create(dto);
    return { success: true, data: user, message: 'Employee created successfully' };
  }

  @Get()
  @Roles(
    UserRole.GENERAL_MANAGER,
    UserRole.OPERATIONS_MANAGER,
    UserRole.HR_MANAGER,
    UserRole.ACCOUNTANT,
  )
  @ApiOperation({ summary: 'List all employees with pagination and search' })
  async findAll(@Query() query: PaginationDto) {
    return this.usersService.findAll(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get employee by ID' })
  async findOne(@Param('id') id: string) {
    const user = await this.usersService.findOne(id);
    return { success: true, data: user, message: 'Employee retrieved' };
  }

  @Put(':id')
  @Roles(UserRole.GENERAL_MANAGER, UserRole.HR_MANAGER)
  @ApiOperation({ summary: 'Update employee details' })
  async update(@Param('id') id: string, @Body() dto: UpdateUserDto) {
    const user = await this.usersService.update(id, dto);
    return { success: true, data: user, message: 'Employee updated' };
  }

  @Post(':id/reset-password')
  @Roles(UserRole.GENERAL_MANAGER, UserRole.HR_MANAGER)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Reset employee password (admin action)' })
  async resetPassword(
    @Param('id') id: string,
    @Body('newPassword') newPassword: string,
  ) {
    await this.usersService.resetPassword(id, newPassword);
    return { success: true, data: null, message: 'Password reset successfully' };
  }

  @Put(':id/deactivate')
  @Roles(UserRole.GENERAL_MANAGER)
  @ApiOperation({ summary: 'Deactivate an employee account' })
  async deactivate(@Param('id') id: string) {
    await this.usersService.deactivate(id);
    return { success: true, data: null, message: 'Employee deactivated' };
  }
}
