# Limitations and future scope

## Scientific validity

The training and evaluation acquisitions contain known plants, with limited independent biological specimens and potential spatial dependence. Test reuse limits claims of generalization. Independent plant- and orchard-level evaluation, calibrated probabilities and full-image ground truth are needed. Historical symptomatic fractions describe observed acquisitions, not prospective forecasts or validated disease severity.

## Geospatial interpretation

Experimental hyperspectral imagery lacks valid GPS coordinates. Sentinel-2 is not compatible with the 204-band classifier input. Satellite anomalies can reflect multiple causes, including water stress, phenology and disease; they cannot establish chemical causes or specific diagnoses. OpenStreetMap coverage is incomplete. Detailed satellite screening is limited to the South Tyrol pilot, and estimated risk area is not confirmed affected acreage.

## Deployment

CPU inference takes minutes per observation. Memory sampling may miss instantaneous peaks. Single-process job coordination limits scalability. Raw data and model checkpoints require separate distribution. Several integration and concurrency checks remain outstanding (see validation report). Authentication and public deployment hardening are not established.

## Future work

- Independent biological validation and larger multi-season datasets.
- Probability calibration, uncertainty estimation and prospective forecasting.
- Georeferenced hyperspectral imagery and validated multimodal fusion.
- Expanded regional satellite monitoring and improved orchard inventories.
- Durable distributed queues, authentication and automated integration tests.
