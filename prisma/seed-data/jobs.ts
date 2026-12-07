import type { JobLocation } from "../../src/generated/prisma/client";

export interface VacancySeed {
  title: string;
  /** slug of a JOB_DEPARTMENT category */
  departmentSlug: string;
  location?: JobLocation;
  mandarinRequired?: boolean;
}

const v = (
  departmentSlug: string,
  title: string,
  extra: Pick<VacancySeed, "location" | "mandarinRequired"> = {},
): VacancySeed => ({ title, departmentSlug, ...extra });

/**
 * All open vacancies across the 12 departments, as listed on the existing
 * Careers page. Descriptions and requirements are intentionally empty: HR
 * writes them in Admin → Careers (the original page only listed titles).
 */
export const vacancies: VacancySeed[] = [
  // 1. Centre Management
  v("centre-management", "Centre Manager"),
  v("centre-management", "Landscaping Supervisor"),
  v("centre-management", "Electronic Parking Executive"),
  v("centre-management", "Security Team Leader"),
  v("centre-management", "Concierge / Facilities Coordinator"),

  // 2. Leasing
  v("leasing", "Leasing Manager"),

  // 3. Maintenance
  v("maintenance", "HVAC Technician"),
  v("maintenance", "Team Leader – General Builders (Civil)"),
  v("maintenance", "Senior Technician – Electrical"),
  v("maintenance", "Senior Skilled Supervisor – Ground Systems"),
  v("maintenance", "Trade Assistant – Electrical"),
  v("maintenance", "Trade Assistant Grade 2 (Lift / Building)"),

  // 4. Project (Hera)
  v("project-hera", "Project Coordinator", { location: "HERA" }),

  // 5. Timor Plaza Hotel
  v("timor-plaza-hotel", "Front Office Manager"),
  v("timor-plaza-hotel", "Laundry Attendant"),
  v("timor-plaza-hotel", "Hotel Driver"),
  v("timor-plaza-hotel", "Conference Co-ordinator"),
  v("timor-plaza-hotel", "Housekeeping Attendant"),
  v("timor-plaza-hotel", "Waiter / Waitress"),
  v("timor-plaza-hotel", "Guest Relations Officer", { mandarinRequired: true }),

  // 6. Warehouse
  v("warehouse", "Warehouse Executive"),

  // 7. Construction
  v("construction", "QA/QC Engineer and Quantity Surveyor"),
  v("construction", "Electrical Engineer"),

  // 8. Finance
  v("finance", "Finance Controller"),
  v("finance", "Senior Accounts Officer"),

  // 9. Retail
  v("retail", "Retail Assistant"),
  v("retail", "Junior Retail Store Supervisor"),

  // 10. Human Resource
  v("human-resource", "HR Officer (Training)"),

  // 11. Head Office
  v("head-office", "Executive Assistant", { mandarinRequired: true }),

  // 12. Sales & Marketing
  v("sales-marketing", "Marketing Officer – Social Media Specialist"),
];
