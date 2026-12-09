import React from 'react';
import {Composition, registerRoot} from 'remotion';
import {Film} from './Film';
import props from '../build/props.json';
const Root: React.FC = () => (
  <Composition id="Film" component={Film as any} durationInFrames={(props as any).total} fps={30} width={1920} height={1080} defaultProps={{p: props as any}} />
);
registerRoot(Root);
