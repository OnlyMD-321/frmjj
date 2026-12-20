/**
 * Standalone runner for the insurance expiry alerts (alternative to the HTTP
 * endpoint). Wire into a host crontab or container scheduler:
 *
 *   0 8 * * *  cd /app && npm run cron:insurance-alerts
 */
import "dotenv/config";
import { runInsuranceExpiryAlerts } from "../../src/lib/insurance-alerts";

runInsuranceExpiryAlerts()
  .then((r) => {
    console.info(`[insurance-alerts] alerted=${r.alerted} expired=${r.expired}`);
    process.exit(0);
  })
  .catch((err) => {
    console.error("[insurance-alerts] failed", err);
    process.exit(1);
  });
