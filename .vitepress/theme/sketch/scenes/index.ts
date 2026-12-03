import type { SceneDef } from '../scene';
import { span } from './span';
import { srs } from './srs';
import { ladder } from './ladder';
import { graph } from './graph';
import { linear } from './linear';

export const scenes: Record<string, SceneDef> = { linear, span, srs, ladder, graph };
