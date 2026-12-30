import type { VehicleSpec } from './vehicle';
import norte from '../../content/veiculos/calder-norte.json';
import vanta from '../../content/veiculos/tamsin-vanta.json';
import omner from '../../content/veiculos/brack-omner.json';
import ferrel from '../../content/veiculos/tamsin-ferrel.json';
import selm from '../../content/veiculos/orvane-selm.json';
import kestra from '../../content/veiculos/orvane-kestra.json';
import bastio from '../../content/veiculos/calder-bastio.json';
import ridgel from '../../content/veiculos/brack-ridgel.json';
import dolven from '../../content/veiculos/brack-dolven.json';
import patrulha from '../../content/veiculos/calder-patrulha.json';
import cobre from '../../content/veiculos/tamsin-cobre.json';
import marisk from '../../content/veiculos/marisk-24.json';
/** Veículos prontos, na ordem em que aparecem no jogo. O primeiro é o do teste de desempenho. */
export const SPECS = [norte, vanta, omner, ferrel, selm, kestra, bastio, ridgel, dolven, patrulha, cobre, marisk] as unknown as VehicleSpec[];
export const [NORTE, VANTA, OMNER, FERREL] = SPECS as [VehicleSpec, VehicleSpec, VehicleSpec, VehicleSpec];
