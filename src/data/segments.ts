// Market segments (market.md §2): size, growth, category mix, price sensitivity and feature weights per era.
// Era-start sizes are shares of the world money scale [4e7, 1.5e8, 2.5e9, 4e10, 5e11, 2.5e12] $/yr;
// growth is chosen so a segment's size roughly reaches the next era's starting size.
import type { Segment } from '../sim/types/content';

export const segments: Segment[] = [
  {
    id: 'hobbyist',
    name: 'Hobbyists',
    requiresUnlock: false,
    eras: [
      {
        size: 16800000, growth: 0.086, priceSensitivity: 1.5,
        qualityWeight: 0.8, brandWeight: 0.4, brandTrack: 'consumer', outsideUtility: 0.4,
        categoryMix: { kit_computer: 0.45, hobby_software: 0.25, peripheral: 0.1, dev_tools: 0.08, game: 0.07, os: 0.05 },
        featureWeights: { performance: 0.352, usability: 0.118, capability: 0.353, reliability: 0.118, connectivity: 0, media: 0.035, security: 0.018, intelligence: 0.006, portability: 0 },
      },
      {
        size: 30000000, growth: 0.209, priceSensitivity: 1.5,
        qualityWeight: 0.8, brandWeight: 0.4, brandTrack: 'consumer', outsideUtility: 0.2,
        categoryMix: { kit_computer: 0.25, hobby_software: 0.15, pc: 0.25, peripheral: 0.1, dev_tools: 0.1, game: 0.1, os: 0.05 },
        featureWeights: { performance: 0.314, usability: 0.105, capability: 0.314, reliability: 0.105, connectivity: 0.031, media: 0.084, security: 0.026, intelligence: 0.016, portability: 0.005 },
      },
      {
        size: 200000000, growth: 0.231, priceSensitivity: 1.5,
        qualityWeight: 0.8, brandWeight: 0.4, brandTrack: 'consumer', outsideUtility: 0.1,
        categoryMix: { pc: 0.35, dev_tools: 0.15, game: 0.15, peripheral: 0.1, os: 0.1, browser: 0.05, console: 0.05, search: 0.05 },
        featureWeights: { performance: 0.275, usability: 0.091, capability: 0.274, reliability: 0.091, connectivity: 0.091, media: 0.091, security: 0.046, intelligence: 0.027, portability: 0.014 },
      },
      {
        size: 1600000000, growth: 0.121, priceSensitivity: 1.425,
        qualityWeight: 0.8, brandWeight: 0.4, brandTrack: 'consumer', outsideUtility: 0,
        categoryMix: { pc: 0.2, dev_tools: 0.1, game: 0.15, peripheral: 0.1, os: 0.05, smartphone: 0.15, mobile_app: 0.08, console: 0.05, social_network: 0.07, browser: 0.05 },
        featureWeights: { performance: 0.243, usability: 0.08, capability: 0.241, reliability: 0.08, connectivity: 0.112, media: 0.096, security: 0.052, intelligence: 0.048, portability: 0.048 },
      },
      {
        size: 5000000000, growth: 0.175, priceSensitivity: 1.35,
        qualityWeight: 0.8, brandWeight: 0.4, brandTrack: 'consumer', outsideUtility: -0.1,
        categoryMix: { smartphone: 0.2, pc: 0.15, game: 0.15, mobile_app: 0.1, social_network: 0.1, dev_tools: 0.08, console: 0.05, os: 0.04, browser: 0.03, cloud_infra: 0.03, app_store: 0.04, search: 0.03 },
        featureWeights: { performance: 0.22, usability: 0.073, capability: 0.22, reliability: 0.073, connectivity: 0.117, media: 0.095, security: 0.059, intelligence: 0.088, portability: 0.055 },
      },
      {
        size: 25000000000, growth: 0.04, priceSensitivity: 1.275,
        qualityWeight: 0.8, brandWeight: 0.4, brandTrack: 'consumer', outsideUtility: -0.2,
        categoryMix: { smartphone: 0.2, game: 0.16, mobile_app: 0.1, social_network: 0.1, ai_app: 0.1, dev_tools: 0.08, cloud_infra: 0.04, os: 0.04, robotics: 0.04, console: 0.06, search: 0.04, foundation_model: 0.04 },
        featureWeights: { performance: 0.193, usability: 0.065, capability: 0.194, reliability: 0.065, connectivity: 0.104, media: 0.084, security: 0.052, intelligence: 0.194, portability: 0.049 },
      },
    ],
  },
  {
    id: 'home',
    name: 'Home Users',
    requiresUnlock: false,
    eras: [
      {
        size: 6400000, growth: 0.264, priceSensitivity: 2,
        qualityWeight: 1, brandWeight: 0.9, brandTrack: 'consumer', outsideUtility: 0.6,
        categoryMix: { kit_computer: 0.4, hobby_software: 0.15, game: 0.25, peripheral: 0.1, os: 0.1 },
        featureWeights: { performance: 0.153, usability: 0.306, capability: 0.205, reliability: 0.205, connectivity: 0, media: 0.092, security: 0.031, intelligence: 0.008, portability: 0 },
      },
      {
        size: 33000000, growth: 0.336, priceSensitivity: 2,
        qualityWeight: 1, brandWeight: 0.9, brandTrack: 'consumer', outsideUtility: 0.4,
        categoryMix: { pc: 0.35, game: 0.15, console: 0.15, hobby_software: 0.05, peripheral: 0.1, office_suite: 0.1, kit_computer: 0.05, os: 0.05 },
        featureWeights: { performance: 0.121, usability: 0.242, capability: 0.161, reliability: 0.161, connectivity: 0.048, media: 0.193, security: 0.04, intelligence: 0.018, portability: 0.016 },
      },
      {
        size: 600000000, growth: 0.32, priceSensitivity: 2,
        qualityWeight: 1, brandWeight: 0.9, brandTrack: 'consumer', outsideUtility: 0.3,
        categoryMix: { pc: 0.24, pda: 0.06, game: 0.15, console: 0.1, peripheral: 0.08, office_suite: 0.08, browser: 0.08, search: 0.08, ecommerce: 0.08, os: 0.045, security_suite: 0.005 },
        featureWeights: { performance: 0.096, usability: 0.192, capability: 0.129, reliability: 0.129, connectivity: 0.129, media: 0.193, security: 0.064, intelligence: 0.029, portability: 0.039 },
      },
      {
        size: 9600000000, growth: 0.276, priceSensitivity: 1.9,
        qualityWeight: 1, brandWeight: 0.9, brandTrack: 'consumer', outsideUtility: 0.2,
        categoryMix: { pc: 0.12, pda: 0.03, smartphone: 0.2, game: 0.1, console: 0.08, mobile_app: 0.1, social_network: 0.1, search: 0.06, ecommerce: 0.08, browser: 0.04, office_suite: 0.04, app_store: 0.03, ad_network: 0.02 },
        featureWeights: { performance: 0.077, usability: 0.154, capability: 0.103, reliability: 0.103, connectivity: 0.144, media: 0.183, security: 0.067, intelligence: 0.046, portability: 0.123 },
      },
      {
        size: 110000000000, growth: 0.163, priceSensitivity: 1.8,
        qualityWeight: 1, brandWeight: 0.9, brandTrack: 'consumer', outsideUtility: 0.1,
        categoryMix: { smartphone: 0.204, wearable: 0.036, mobile_app: 0.12, social_network: 0.12, game: 0.1, pc: 0.1, search: 0.06, ecommerce: 0.08, console: 0.06, app_store: 0.04, browser: 0.03, ad_network: 0.03, saas_app: 0.02 },
        featureWeights: { performance: 0.068, usability: 0.136, capability: 0.091, reliability: 0.091, connectivity: 0.145, media: 0.178, security: 0.073, intelligence: 0.082, portability: 0.136 },
      },
      {
        size: 500000000000, growth: 0.04, priceSensitivity: 1.7,
        qualityWeight: 1, brandWeight: 0.9, brandTrack: 'consumer', outsideUtility: 0,
        categoryMix: { smartphone: 0.153, wearable: 0.027, ai_app: 0.14, mobile_app: 0.1, social_network: 0.1, game: 0.1, search: 0.06, ecommerce: 0.08, console: 0.05, robotics: 0.06, app_store: 0.04, saas_app: 0.03, ad_network: 0.03, foundation_model: 0.03 },
        featureWeights: { performance: 0.061, usability: 0.121, capability: 0.081, reliability: 0.081, connectivity: 0.13, media: 0.158, security: 0.065, intelligence: 0.182, portability: 0.121 },
      },
    ],
  },
  {
    id: 'students',
    name: 'Students',
    requiresUnlock: false,
    eras: [
      {
        size: 2400000, growth: 0.258, priceSensitivity: 2.5,
        qualityWeight: 0.8, brandWeight: 0.6, brandTrack: 'consumer', outsideUtility: 0.8,
        categoryMix: { kit_computer: 0.35, hobby_software: 0.3, dev_tools: 0.15, peripheral: 0.1, game: 0.1 },
        featureWeights: { performance: 0.16, usability: 0.322, capability: 0.267, reliability: 0.16, connectivity: 0, media: 0.064, security: 0.016, intelligence: 0.011, portability: 0 },
      },
      {
        size: 12000000, growth: 0.325, priceSensitivity: 2.5,
        qualityWeight: 0.8, brandWeight: 0.6, brandTrack: 'consumer', outsideUtility: 0.6,
        categoryMix: { pc: 0.35, office_suite: 0.15, dev_tools: 0.15, game: 0.1, peripheral: 0.1, hobby_software: 0.05, os: 0.05, kit_computer: 0.05 },
        featureWeights: { performance: 0.13, usability: 0.259, capability: 0.216, reliability: 0.13, connectivity: 0.052, media: 0.139, security: 0.022, intelligence: 0.026, portability: 0.026 },
      },
      {
        size: 200000000, growth: 0.302, priceSensitivity: 2.5,
        qualityWeight: 0.8, brandWeight: 0.6, brandTrack: 'consumer', outsideUtility: 0.5,
        categoryMix: { pc: 0.224, pda: 0.056, office_suite: 0.15, dev_tools: 0.12, game: 0.1, browser: 0.1, search: 0.1, peripheral: 0.05, ecommerce: 0.05, os: 0.05 },
        featureWeights: { performance: 0.103, usability: 0.209, capability: 0.172, reliability: 0.103, connectivity: 0.138, media: 0.138, security: 0.034, intelligence: 0.041, portability: 0.062 },
      },
      {
        size: 2800000000, growth: 0.268, priceSensitivity: 2.375,
        qualityWeight: 0.8, brandWeight: 0.6, brandTrack: 'consumer', outsideUtility: 0.4,
        categoryMix: { pc: 0.112, pda: 0.028, smartphone: 0.2, mobile_app: 0.12, social_network: 0.14, game: 0.08, office_suite: 0.08, search: 0.08, ecommerce: 0.04, app_store: 0.04, browser: 0.03, ad_network: 0.02, dev_tools: 0.03 },
        featureWeights: { performance: 0.078, usability: 0.157, capability: 0.131, reliability: 0.078, connectivity: 0.146, media: 0.125, security: 0.034, intelligence: 0.063, portability: 0.188 },
      },
      {
        size: 30000000000, growth: 0.153, priceSensitivity: 2.25,
        qualityWeight: 0.8, brandWeight: 0.6, brandTrack: 'consumer', outsideUtility: 0.3,
        categoryMix: { smartphone: 0.204, wearable: 0.036, mobile_app: 0.14, social_network: 0.16, game: 0.08, pc: 0.1, search: 0.06, app_store: 0.05, saas_app: 0.05, ecommerce: 0.04, ad_network: 0.03, office_suite: 0.03, browser: 0.02 },
        featureWeights: { performance: 0.068, usability: 0.136, capability: 0.114, reliability: 0.068, connectivity: 0.145, media: 0.118, security: 0.036, intelligence: 0.109, portability: 0.206 },
      },
      {
        size: 125000000000, growth: 0.04, priceSensitivity: 2.125,
        qualityWeight: 0.8, brandWeight: 0.6, brandTrack: 'consumer', outsideUtility: 0.2,
        categoryMix: { smartphone: 0.17, wearable: 0.03, ai_app: 0.18, mobile_app: 0.12, social_network: 0.12, game: 0.08, search: 0.06, saas_app: 0.06, ecommerce: 0.04, app_store: 0.04, ad_network: 0.02, foundation_model: 0.04, console: 0.04 },
        featureWeights: { performance: 0.059, usability: 0.117, capability: 0.098, reliability: 0.059, connectivity: 0.125, media: 0.102, security: 0.031, intelligence: 0.233, portability: 0.176 },
      },
    ],
  },
  {
    id: 'smb',
    name: 'Small Business',
    requiresUnlock: false,
    eras: [
      {
        size: 4000000, growth: 0.314, priceSensitivity: 1.6,
        qualityWeight: 1.2, brandWeight: 1, brandTrack: 'enterprise', outsideUtility: 0.6,
        categoryMix: { kit_computer: 0.5, peripheral: 0.15, os: 0.15, hobby_software: 0.1, dev_tools: 0.1 },
        featureWeights: { performance: 0.095, usability: 0.239, capability: 0.287, reliability: 0.286, connectivity: 0, media: 0.029, security: 0.057, intelligence: 0.007, portability: 0 },
      },
      {
        size: 27000000, growth: 0.325, priceSensitivity: 1.6,
        qualityWeight: 1.2, brandWeight: 1, brandTrack: 'enterprise', outsideUtility: 0.4,
        categoryMix: { pc: 0.4, office_suite: 0.2, business_db: 0.1, peripheral: 0.1, os: 0.1, dev_tools: 0.05, kit_computer: 0.05 },
        featureWeights: { performance: 0.081, usability: 0.204, capability: 0.246, reliability: 0.244, connectivity: 0.049, media: 0.065, security: 0.081, intelligence: 0.018, portability: 0.012 },
      },
      {
        size: 450000000, growth: 0.287, priceSensitivity: 1.6,
        qualityWeight: 1.2, brandWeight: 1, brandTrack: 'enterprise', outsideUtility: 0.3,
        categoryMix: { pc: 0.2, pda: 0.05, office_suite: 0.18, business_db: 0.09, security_suite: 0.03, network_gear: 0.1, browser: 0.05, ecommerce: 0.1, peripheral: 0.08, os: 0.07, search: 0.05 },
        featureWeights: { performance: 0.065, usability: 0.162, capability: 0.195, reliability: 0.195, connectivity: 0.13, media: 0.065, security: 0.13, intelligence: 0.029, portability: 0.029 },
      },
      {
        size: 5600000000, growth: 0.296, priceSensitivity: 1.52,
        qualityWeight: 1.2, brandWeight: 1, brandTrack: 'enterprise', outsideUtility: 0.2,
        categoryMix: { pc: 0.144, pda: 0.036, office_suite: 0.12, business_db: 0.075, security_suite: 0.025, network_gear: 0.1, smartphone: 0.12, ecommerce: 0.11, search: 0.05, mobile_app: 0.05, os: 0.05, app_store: 0.02, ad_network: 0.06, social_network: 0.02, browser: 0.02 },
        featureWeights: { performance: 0.053, usability: 0.133, capability: 0.159, reliability: 0.16, connectivity: 0.149, media: 0.064, security: 0.138, intelligence: 0.048, portability: 0.096 },
      },
      {
        size: 75000000000, growth: 0.167, priceSensitivity: 1.44,
        qualityWeight: 1.2, brandWeight: 1, brandTrack: 'enterprise', outsideUtility: 0.1,
        categoryMix: { saas_app: 0.2, pc: 0.1, office_suite: 0.08, smartphone: 0.12, ecommerce: 0.1, network_gear: 0.06, business_db: 0.045, security_suite: 0.015, cloud_infra: 0.06, ad_network: 0.08, search: 0.04, mobile_app: 0.04, os: 0.03, social_network: 0.03 },
        featureWeights: { performance: 0.047, usability: 0.118, capability: 0.141, reliability: 0.141, connectivity: 0.15, media: 0.061, security: 0.151, intelligence: 0.085, portability: 0.106 },
      },
      {
        size: 350000000000, growth: 0.04, priceSensitivity: 1.36,
        qualityWeight: 1.2, brandWeight: 1, brandTrack: 'enterprise', outsideUtility: 0,
        categoryMix: { saas_app: 0.22, ai_app: 0.14, cloud_infra: 0.08, smartphone: 0.1, ecommerce: 0.1, business_db: 0.045, security_suite: 0.015, network_gear: 0.05, ad_network: 0.08, search: 0.03, mobile_app: 0.03, robotics: 0.03, foundation_model: 0.04, os: 0.02, social_network: 0.02 },
        featureWeights: { performance: 0.042, usability: 0.104, capability: 0.125, reliability: 0.125, connectivity: 0.134, media: 0.054, security: 0.134, intelligence: 0.188, portability: 0.094 },
      },
    ],
  },
  {
    id: 'enterprise',
    name: 'Enterprise',
    requiresUnlock: false,
    eras: [
      {
        size: 1600000, growth: 0.377, priceSensitivity: 0.8,
        qualityWeight: 1.6, brandWeight: 1.3, brandTrack: 'enterprise', outsideUtility: 0.5,
        categoryMix: { kit_computer: 0.4, os: 0.2, peripheral: 0.15, dev_tools: 0.15, hobby_software: 0.1 },
        featureWeights: { performance: 0.167, usability: 0.126, capability: 0.251, reliability: 0.335, connectivity: 0, media: 0.013, security: 0.1, intelligence: 0.008, portability: 0 },
      },
      {
        size: 15000000, growth: 0.37, priceSensitivity: 0.8,
        qualityWeight: 1.6, brandWeight: 1.3, brandTrack: 'enterprise', outsideUtility: 0.3,
        categoryMix: { pc: 0.35, business_db: 0.2, office_suite: 0.15, os: 0.1, peripheral: 0.1, dev_tools: 0.1 },
        featureWeights: { performance: 0.144, usability: 0.108, capability: 0.216, reliability: 0.287, connectivity: 0.043, media: 0.029, security: 0.144, intelligence: 0.022, portability: 0.007 },
      },
      {
        size: 350000000, growth: 0.381, priceSensitivity: 0.8,
        qualityWeight: 1.6, brandWeight: 1.3, brandTrack: 'enterprise', outsideUtility: 0.2,
        categoryMix: { pc: 0.2, business_db: 0.165, security_suite: 0.055, network_gear: 0.18, office_suite: 0.12, os: 0.08, dev_tools: 0.08, ecommerce: 0.05, peripheral: 0.05, browser: 0.02 },
        featureWeights: { performance: 0.112, usability: 0.084, capability: 0.168, reliability: 0.222, connectivity: 0.112, media: 0.028, security: 0.223, intelligence: 0.034, portability: 0.017 },
      },
      {
        size: 8800000000, growth: 0.319, priceSensitivity: 0.76,
        qualityWeight: 1.6, brandWeight: 1.3, brandTrack: 'enterprise', outsideUtility: 0.1,
        categoryMix: { business_db: 0.15, security_suite: 0.05, network_gear: 0.18, pc: 0.12, office_suite: 0.1, smartphone: 0.1, os: 0.08, mobile_app: 0.06, dev_tools: 0.06, ecommerce: 0.04, search: 0.02, app_store: 0.02, ad_network: 0.02 },
        featureWeights: { performance: 0.093, usability: 0.07, capability: 0.14, reliability: 0.186, connectivity: 0.13, media: 0.028, security: 0.241, intelligence: 0.056, portability: 0.056 },
      },
      {
        size: 140000000000, growth: 0.183, priceSensitivity: 0.72,
        qualityWeight: 1.6, brandWeight: 1.3, brandTrack: 'enterprise', outsideUtility: 0,
        categoryMix: { saas_app: 0.26, cloud_infra: 0.2, business_db: 0.09, security_suite: 0.03, network_gear: 0.1, pc: 0.06, smartphone: 0.08, office_suite: 0.04, os: 0.04, ad_network: 0.04, mobile_app: 0.03, dev_tools: 0.03 },
        featureWeights: { performance: 0.081, usability: 0.061, capability: 0.122, reliability: 0.162, connectivity: 0.13, media: 0.026, security: 0.26, intelligence: 0.097, portability: 0.061 },
      },
      {
        size: 750000000000, growth: 0.04, priceSensitivity: 0.68,
        qualityWeight: 1.6, brandWeight: 1.3, brandTrack: 'enterprise', outsideUtility: -0.1,
        categoryMix: { saas_app: 0.22, ai_app: 0.16, cloud_infra: 0.18, business_db: 0.075, security_suite: 0.025, network_gear: 0.08, foundation_model: 0.06, robotics: 0.08, smartphone: 0.04, ad_network: 0.03, os: 0.03, dev_tools: 0.02 },
        featureWeights: { performance: 0.071, usability: 0.053, capability: 0.106, reliability: 0.142, connectivity: 0.113, media: 0.023, security: 0.227, intelligence: 0.212, portability: 0.053 },
      },
    ],
  },
  {
    id: 'government',
    name: 'Government',
    requiresUnlock: true,
    eras: [
      {
        size: 800000, growth: 0.334, priceSensitivity: 0.6,
        qualityWeight: 1.4, brandWeight: 1.1, brandTrack: 'enterprise', outsideUtility: 0.8,
        categoryMix: { kit_computer: 0.4, os: 0.2, peripheral: 0.2, dev_tools: 0.2 },
        featureWeights: { performance: 0.098, usability: 0.098, capability: 0.245, reliability: 0.392, connectivity: 0, media: 0.015, security: 0.147, intelligence: 0.005, portability: 0 },
      },
      {
        size: 6000000, growth: 0.355, priceSensitivity: 0.6,
        qualityWeight: 1.4, brandWeight: 1.1, brandTrack: 'enterprise', outsideUtility: 0.6,
        categoryMix: { pc: 0.35, business_db: 0.2, office_suite: 0.15, os: 0.1, peripheral: 0.1, dev_tools: 0.1 },
        featureWeights: { performance: 0.084, usability: 0.084, capability: 0.21, reliability: 0.336, connectivity: 0.025, media: 0.034, security: 0.21, intelligence: 0.013, portability: 0.004 },
      },
      {
        size: 125000000, growth: 0.344, priceSensitivity: 0.6,
        qualityWeight: 1.4, brandWeight: 1.1, brandTrack: 'enterprise', outsideUtility: 0.5,
        categoryMix: { pc: 0.22, business_db: 0.165, security_suite: 0.055, network_gear: 0.15, office_suite: 0.15, os: 0.1, dev_tools: 0.06, peripheral: 0.05, browser: 0.05 },
        featureWeights: { performance: 0.065, usability: 0.065, capability: 0.162, reliability: 0.259, connectivity: 0.065, media: 0.032, security: 0.323, intelligence: 0.019, portability: 0.01 },
      },
      {
        size: 2400000000, growth: 0.307, priceSensitivity: 0.57,
        qualityWeight: 1.4, brandWeight: 1.1, brandTrack: 'enterprise', outsideUtility: 0.4,
        categoryMix: { business_db: 0.165, security_suite: 0.055, network_gear: 0.15, pc: 0.15, office_suite: 0.12, os: 0.1, smartphone: 0.08, dev_tools: 0.06, peripheral: 0.04, browser: 0.04, mobile_app: 0.02, app_store: 0.02 },
        featureWeights: { performance: 0.055, usability: 0.055, capability: 0.137, reliability: 0.22, connectivity: 0.077, media: 0.033, security: 0.357, intelligence: 0.033, portability: 0.033 },
      },
      {
        size: 35000000000, growth: 0.19, priceSensitivity: 0.54,
        qualityWeight: 1.4, brandWeight: 1.1, brandTrack: 'enterprise', outsideUtility: 0.3,
        categoryMix: { cloud_infra: 0.16, saas_app: 0.18, business_db: 0.12, security_suite: 0.04, network_gear: 0.12, pc: 0.08, os: 0.06, smartphone: 0.08, office_suite: 0.06, dev_tools: 0.04, browser: 0.03, mobile_app: 0.03 },
        featureWeights: { performance: 0.048, usability: 0.048, capability: 0.121, reliability: 0.193, connectivity: 0.077, media: 0.031, security: 0.388, intelligence: 0.058, portability: 0.036 },
      },
      {
        size: 200000000000, growth: 0.04, priceSensitivity: 0.51,
        qualityWeight: 1.4, brandWeight: 1.1, brandTrack: 'enterprise', outsideUtility: 0.2,
        categoryMix: { cloud_infra: 0.18, saas_app: 0.16, ai_app: 0.12, business_db: 0.105, security_suite: 0.035, network_gear: 0.1, foundation_model: 0.06, robotics: 0.08, os: 0.04, smartphone: 0.06, dev_tools: 0.03, search: 0.03 },
        featureWeights: { performance: 0.044, usability: 0.044, capability: 0.111, reliability: 0.178, connectivity: 0.071, media: 0.029, security: 0.357, intelligence: 0.133, portability: 0.033 },
      },
    ],
  },
  {
    id: 'developers',
    name: 'Developers',
    requiresUnlock: false,
    eras: [
      {
        size: 3200000, growth: 0.159, priceSensitivity: 1,
        qualityWeight: 1.3, brandWeight: 0.5, brandTrack: 'consumer', outsideUtility: 0.6,
        categoryMix: { dev_tools: 0.4, os: 0.2, kit_computer: 0.2, hobby_software: 0.1, peripheral: 0.1 },
        featureWeights: { performance: 0.3, usability: 0.15, capability: 0.3, reliability: 0.187, connectivity: 0, media: 0.011, security: 0.045, intelligence: 0.007, portability: 0 },
      },
      {
        size: 9000000, growth: 0.345, priceSensitivity: 1,
        qualityWeight: 1.3, brandWeight: 0.5, brandTrack: 'consumer', outsideUtility: 0.4,
        categoryMix: { dev_tools: 0.35, pc: 0.25, os: 0.15, business_db: 0.1, peripheral: 0.05, game: 0.05, hobby_software: 0.05 },
        featureWeights: { performance: 0.269, usability: 0.134, capability: 0.268, reliability: 0.168, connectivity: 0.04, media: 0.027, security: 0.067, intelligence: 0.02, portability: 0.007 },
      },
      {
        size: 175000000, growth: 0.337, priceSensitivity: 1,
        qualityWeight: 1.3, brandWeight: 0.5, brandTrack: 'consumer', outsideUtility: 0.3,
        categoryMix: { dev_tools: 0.3, os: 0.15, pc: 0.2, business_db: 0.1, network_gear: 0.05, browser: 0.08, search: 0.05, game: 0.02, peripheral: 0.05 },
        featureWeights: { performance: 0.222, usability: 0.112, capability: 0.223, reliability: 0.14, connectivity: 0.112, media: 0.028, security: 0.112, intelligence: 0.034, portability: 0.017 },
      },
      {
        size: 3200000000, growth: 0.251, priceSensitivity: 0.95,
        qualityWeight: 1.3, brandWeight: 0.5, brandTrack: 'consumer', outsideUtility: 0.2,
        categoryMix: { dev_tools: 0.28, os: 0.12, smartphone: 0.12, pc: 0.12, business_db: 0.08, mobile_app: 0.08, network_gear: 0.05, app_store: 0.05, browser: 0.04, search: 0.03, social_network: 0.02, peripheral: 0.01 },
        featureWeights: { performance: 0.192, usability: 0.096, capability: 0.191, reliability: 0.12, connectivity: 0.134, media: 0.029, security: 0.124, intelligence: 0.057, portability: 0.057 },
      },
      {
        size: 30000000000, growth: 0.193, priceSensitivity: 0.9,
        qualityWeight: 1.3, brandWeight: 0.5, brandTrack: 'consumer', outsideUtility: 0.1,
        categoryMix: { cloud_infra: 0.22, dev_tools: 0.2, saas_app: 0.1, os: 0.08, smartphone: 0.1, business_db: 0.06, network_gear: 0.06, mobile_app: 0.06, app_store: 0.04, pc: 0.04, browser: 0.02, social_network: 0.02 },
        featureWeights: { performance: 0.171, usability: 0.085, capability: 0.171, reliability: 0.107, connectivity: 0.136, media: 0.028, security: 0.136, intelligence: 0.102, portability: 0.064 },
      },
      {
        size: 175000000000, growth: 0.04, priceSensitivity: 0.85,
        qualityWeight: 1.3, brandWeight: 0.5, brandTrack: 'consumer', outsideUtility: 0,
        categoryMix: { cloud_infra: 0.24, dev_tools: 0.18, ai_app: 0.14, foundation_model: 0.1, saas_app: 0.06, os: 0.06, smartphone: 0.06, business_db: 0.04, network_gear: 0.04, mobile_app: 0.04, app_store: 0.02, robotics: 0.02 },
        featureWeights: { performance: 0.148, usability: 0.074, capability: 0.148, reliability: 0.092, connectivity: 0.118, media: 0.024, security: 0.118, intelligence: 0.223, portability: 0.055 },
      },
    ],
  },
  {
    id: 'gamers',
    name: 'Gamers',
    requiresUnlock: false,
    eras: [
      {
        size: 3200000, growth: 0.208, priceSensitivity: 1.5,
        qualityWeight: 1.2, brandWeight: 0.9, brandTrack: 'consumer', outsideUtility: 0.4,
        categoryMix: { game: 0.55, kit_computer: 0.25, peripheral: 0.1, hobby_software: 0.05, os: 0.05 },
        featureWeights: { performance: 0.445, usability: 0.134, capability: 0.178, reliability: 0.089, connectivity: 0, media: 0.134, security: 0.013, intelligence: 0.007, portability: 0 },
      },
      {
        size: 12000000, growth: 0.355, priceSensitivity: 1.5,
        qualityWeight: 1.2, brandWeight: 0.9, brandTrack: 'consumer', outsideUtility: 0.2,
        categoryMix: { game: 0.3, console: 0.3, pc: 0.25, peripheral: 0.1, os: 0.05 },
        featureWeights: { performance: 0.339, usability: 0.102, capability: 0.136, reliability: 0.068, connectivity: 0.041, media: 0.272, security: 0.017, intelligence: 0.015, portability: 0.01 },
      },
      {
        size: 250000000, growth: 0.29, priceSensitivity: 1.5,
        qualityWeight: 1.2, brandWeight: 0.9, brandTrack: 'consumer', outsideUtility: 0.1,
        categoryMix: { game: 0.35, console: 0.25, pc: 0.25, peripheral: 0.08, network_gear: 0.02, browser: 0.05 },
        featureWeights: { performance: 0.279, usability: 0.084, capability: 0.112, reliability: 0.056, connectivity: 0.112, media: 0.279, security: 0.028, intelligence: 0.025, portability: 0.025 },
      },
      {
        size: 3200000000, growth: 0.287, priceSensitivity: 1.425,
        qualityWeight: 1.2, brandWeight: 0.9, brandTrack: 'consumer', outsideUtility: 0,
        categoryMix: { game: 0.3, console: 0.22, pc: 0.15, smartphone: 0.12, mobile_app: 0.08, peripheral: 0.03, app_store: 0.04, social_network: 0.04, browser: 0.02 },
        featureWeights: { performance: 0.231, usability: 0.069, capability: 0.092, reliability: 0.046, connectivity: 0.129, media: 0.278, security: 0.03, intelligence: 0.042, portability: 0.083 },
      },
      {
        size: 40000000000, growth: 0.159, priceSensitivity: 1.35,
        qualityWeight: 1.2, brandWeight: 0.9, brandTrack: 'consumer', outsideUtility: -0.1,
        categoryMix: { game: 0.32, console: 0.2, smartphone: 0.119, wearable: 0.021, pc: 0.12, mobile_app: 0.08, social_network: 0.06, app_store: 0.04, cloud_infra: 0.02, browser: 0.02 },
        featureWeights: { performance: 0.208, usability: 0.062, capability: 0.083, reliability: 0.042, connectivity: 0.133, media: 0.27, security: 0.033, intelligence: 0.075, portability: 0.094 },
      },
      {
        size: 175000000000, growth: 0.04, priceSensitivity: 1.275,
        qualityWeight: 1.2, brandWeight: 0.9, brandTrack: 'consumer', outsideUtility: -0.2,
        categoryMix: { game: 0.36, console: 0.2, smartphone: 0.119, wearable: 0.021, ai_app: 0.08, mobile_app: 0.06, social_network: 0.06, app_store: 0.04, cloud_infra: 0.04, foundation_model: 0.02 },
        featureWeights: { performance: 0.187, usability: 0.056, capability: 0.075, reliability: 0.037, connectivity: 0.12, media: 0.243, security: 0.03, intelligence: 0.168, portability: 0.084 },
      },
    ],
  },
  {
    id: 'creators',
    name: 'Creators',
    requiresUnlock: false,
    eras: [
      {
        size: 1600000, growth: 0.208, priceSensitivity: 1.2,
        qualityWeight: 1.4, brandWeight: 0.8, brandTrack: 'consumer', outsideUtility: 0.6,
        categoryMix: { kit_computer: 0.35, hobby_software: 0.2, peripheral: 0.2, game: 0.15, dev_tools: 0.1 },
        featureWeights: { performance: 0.246, usability: 0.245, capability: 0.245, reliability: 0.122, connectivity: 0, media: 0.122, security: 0.012, intelligence: 0.008, portability: 0 },
      },
      {
        size: 6000000, growth: 0.38, priceSensitivity: 1.2,
        qualityWeight: 1.4, brandWeight: 0.8, brandTrack: 'consumer', outsideUtility: 0.4,
        categoryMix: { pc: 0.45, peripheral: 0.2, office_suite: 0.1, game: 0.1, os: 0.05, dev_tools: 0.05, hobby_software: 0.05 },
        featureWeights: { performance: 0.191, usability: 0.191, capability: 0.191, reliability: 0.096, connectivity: 0.029, media: 0.254, security: 0.016, intelligence: 0.019, portability: 0.013 },
      },
      {
        size: 150000000, growth: 0.34, priceSensitivity: 1.2,
        qualityWeight: 1.4, brandWeight: 0.8, brandTrack: 'consumer', outsideUtility: 0.3,
        categoryMix: { pc: 0.28, pda: 0.07, peripheral: 0.12, office_suite: 0.1, browser: 0.08, game: 0.08, ecommerce: 0.07, search: 0.07, dev_tools: 0.05, os: 0.08 },
        featureWeights: { performance: 0.16, usability: 0.16, capability: 0.16, reliability: 0.08, connectivity: 0.08, media: 0.269, security: 0.027, intelligence: 0.032, portability: 0.032 },
      },
      {
        size: 2800000000, growth: 0.287, priceSensitivity: 1.14,
        qualityWeight: 1.4, brandWeight: 0.8, brandTrack: 'consumer', outsideUtility: 0.2,
        categoryMix: { pc: 0.176, pda: 0.044, smartphone: 0.18, mobile_app: 0.1, social_network: 0.12, peripheral: 0.04, office_suite: 0.06, app_store: 0.05, browser: 0.05, game: 0.06, ecommerce: 0.04, search: 0.04, ad_network: 0.04 },
        featureWeights: { performance: 0.131, usability: 0.131, capability: 0.131, reliability: 0.066, connectivity: 0.092, media: 0.263, security: 0.028, intelligence: 0.053, portability: 0.105 },
      },
      {
        size: 35000000000, growth: 0.19, priceSensitivity: 1.08,
        qualityWeight: 1.4, brandWeight: 0.8, brandTrack: 'consumer', outsideUtility: 0.1,
        categoryMix: { smartphone: 0.17, wearable: 0.03, social_network: 0.16, mobile_app: 0.12, pc: 0.12, saas_app: 0.1, app_store: 0.06, game: 0.06, cloud_infra: 0.06, ad_network: 0.06, office_suite: 0.02, browser: 0.02, search: 0.02 },
        featureWeights: { performance: 0.117, usability: 0.117, capability: 0.117, reliability: 0.059, connectivity: 0.094, media: 0.254, security: 0.031, intelligence: 0.094, portability: 0.117 },
      },
      {
        size: 200000000000, growth: 0.04, priceSensitivity: 1.02,
        qualityWeight: 1.4, brandWeight: 0.8, brandTrack: 'consumer', outsideUtility: 0,
        categoryMix: { ai_app: 0.24, smartphone: 0.136, wearable: 0.024, social_network: 0.14, mobile_app: 0.1, saas_app: 0.08, foundation_model: 0.08, app_store: 0.04, game: 0.06, cloud_infra: 0.04, ad_network: 0.04, robotics: 0.02 },
        featureWeights: { performance: 0.103, usability: 0.103, capability: 0.103, reliability: 0.051, connectivity: 0.082, media: 0.223, security: 0.027, intelligence: 0.205, portability: 0.103 },
      },
    ],
  },
];
