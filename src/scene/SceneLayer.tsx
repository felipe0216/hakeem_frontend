import { Suspense, lazy, useCallback, useState } from 'react';
import './scene.css';
import { StaticArt } from './StaticArt';
import { useSceneSupport } from './useSceneSupport';

const Scene3D = lazy(() => import('./Scene3D'));

interface SceneLayerProps {
  mode: 'hero' | 'chat';
  thinking: boolean;
  rtl: boolean;
}

/** Full-screen backdrop: brand gradient, the artwork, and a veil that darkens it behind the chat. */
export function SceneLayer({ mode, thinking, rtl }: SceneLayerProps) {
  const supported = useSceneSupport();
  const [contextLost, setContextLost] = useState(false);
  const onContextLost = useCallback(() => setContextLost(true), []);
  const animated = supported && !contextLost;

  return (
    <div className="scene-layer" data-mode={mode} aria-hidden>
      <div className="scene-gradient" />
      <div className="scene-veil" />
      <div className="scene-art">
        {animated ? (
          <Suspense fallback={<StaticArt />}>
            <Scene3D mode={mode} thinking={thinking} rtl={rtl} onContextLost={onContextLost} />
          </Suspense>
        ) : (
          <StaticArt />
        )}
      </div>
    </div>
  );
}
