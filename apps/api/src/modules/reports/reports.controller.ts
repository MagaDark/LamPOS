import { Controller, Get, Param, Query } from "@nestjs/common";
import { Roles } from "../../common/roles.decorator";
import { ReportsService } from "./reports.service";

@Controller("reports")
export class ReportsController {
  constructor(private readonly reports: ReportsService) {}

  @Roles("OWNER", "MANAGER")
  @Get("shift/:id")
  async shift(@Param("id") id: string) {
    return this.reports.shiftReport(id);
  }

  @Roles("OWNER", "MANAGER")
  @Get("daily")
  async daily(@Query("date") date: string, @Query("storeId") storeId: string) {
    return this.reports.dailyReport(date, storeId);
  }
}
