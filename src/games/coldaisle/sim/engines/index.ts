/**
 * Cold Aisle 0.2 — Canonical barrel for all 24 modular simulation engines.
 */
import type { EngineId, EngineManifestEntry } from "../schema";

import * as e01 from "./01-life-needs";
import * as e02 from "./02-personal-care";
import * as e03 from "./03-time-sleep";
import * as e04 from "./04-character";
import * as e05 from "./05-mirrors-cameras";
import * as e06 from "./06-banking-credit";
import * as e07 from "./07-bills-utilities";
import * as e08 from "./08-jobs-career";
import * as e09 from "./09-properties-living";
import * as e10 from "./10-leisure-lifestyle";
import * as e11 from "./11-vehicles-fleet";
import * as e12 from "./12-tools-equipment";
import * as e13 from "./13-custom-designer";
import * as e14 from "./14-manufacturing";
import * as e15 from "./15-shipping-logistics";
import * as e16 from "./16-racks-cabling";
import * as e17 from "./17-os-devices";
import * as e18 from "./18-staff-social";
import * as e19 from "./19-ai-models-market";
import * as e20 from "./20-tutorials";
import * as e21 from "./21-auto-arrange";
import * as e22 from "./22-world-events";
import * as e23 from "./23-trophies-progression";
import * as e24 from "./24-asset-attribution";

export const ENGINE_IDS: readonly EngineId[] = [
  "01-life-needs",
  "02-personal-care",
  "03-time-sleep",
  "04-character",
  "05-mirrors-cameras",
  "06-banking-credit",
  "07-bills-utilities",
  "08-jobs-career",
  "09-properties-living",
  "10-leisure-lifestyle",
  "11-vehicles-fleet",
  "12-tools-equipment",
  "13-custom-designer",
  "14-manufacturing",
  "15-shipping-logistics",
  "16-racks-cabling",
  "17-os-devices",
  "18-staff-social",
  "19-ai-models-market",
  "20-tutorials",
  "21-auto-arrange",
  "22-world-events",
  "23-trophies-progression",
  "24-asset-attribution",
];

export const ENGINE_MANIFESTS: readonly EngineManifestEntry[] = [
  e01.ENGINE_MANIFEST,
  e02.ENGINE_MANIFEST,
  e03.ENGINE_MANIFEST,
  e04.ENGINE_MANIFEST,
  e05.ENGINE_MANIFEST,
  e06.ENGINE_MANIFEST,
  e07.ENGINE_MANIFEST,
  e08.ENGINE_MANIFEST,
  e09.ENGINE_MANIFEST,
  e10.ENGINE_MANIFEST,
  e11.ENGINE_MANIFEST,
  e12.ENGINE_MANIFEST,
  e13.ENGINE_MANIFEST,
  e14.ENGINE_MANIFEST,
  e15.ENGINE_MANIFEST,
  e16.ENGINE_MANIFEST,
  e17.ENGINE_MANIFEST,
  e18.ENGINE_MANIFEST,
  e19.ENGINE_MANIFEST,
  e20.ENGINE_MANIFEST,
  e21.ENGINE_MANIFEST,
  e22.ENGINE_MANIFEST,
  e23.ENGINE_MANIFEST,
  e24.ENGINE_MANIFEST,
];

export {
  e01 as lifeNeedsEngine,
  e02 as personalCareEngine,
  e03 as timeSleepEngine,
  e04 as characterEngine,
  e05 as mirrorsCamerasEngine,
  e06 as bankingCreditEngine,
  e07 as billsUtilitiesEngine,
  e08 as jobsCareerEngine,
  e09 as propertiesLivingEngine,
  e10 as leisureLifestyleEngine,
  e11 as vehiclesFleetEngine,
  e12 as toolsEquipmentEngine,
  e13 as customDesignerEngine,
  e14 as manufacturingEngine,
  e15 as shippingLogisticsEngine,
  e16 as racksCablingEngine,
  e17 as osDevicesEngine,
  e18 as staffSocialEngine,
  e19 as aiModelsMarketEngine,
  e20 as tutorialsEngine,
  e21 as autoArrangeEngine,
  e22 as worldEventsEngine,
  e23 as trophiesProgressionEngine,
  e24 as assetAttributionEngine,
};
