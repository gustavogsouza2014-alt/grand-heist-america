import type { VehicleSpec } from './vehicle';
import norte from '../../content/veiculos/calder-norte.json';
import vanta from '../../content/veiculos/tamsin-vanta.json';
import omner from '../../content/veiculos/brack-omner.json';
import ferrel from '../../content/veiculos/tamsin-ferrel.json';
/** Veículos prontos, na ordem em que aparecem no jogo. O primeiro é o do teste de desempenho. */
export const SPECS = [norte, vanta, omner, ferrel] as unknown as VehicleSpec[];
export const [NORTE, VANTA, OMNER, FERREL] = SPECS as [VehicleSpec, VehicleSpec, VehicleSpec, VehicleSpec];
