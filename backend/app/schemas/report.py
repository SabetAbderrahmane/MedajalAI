from datetime import date as dt_date
from pydantic import BaseModel


class ReportPeriod(BaseModel):
    period_start: dt_date
    period_end: dt_date
