import {
  createContext,
  useContext,
  useId,
  useLayoutEffect,
  useMemo,
  useSyncExternalStore,
} from 'react';
import { StyleSheet, View } from 'react-native';

/**
 * App-level overlay layer.
 *
 * Overlays (context menus, popovers, toasts) render above the whole app
 * instead of inside the screen that opened them, so they are never clipped by
 * a ScrollView or covered by a sibling card. The store keeps each overlay's
 * content up to date synchronously, in the same commit as its owner.
 */

function createOverlayStore() {
  let order = [];
  const nodes = new Map();
  const keyListeners = new Set();
  const nodeListeners = new Map();

  return {
    set(key, node) {
      const isNew = !nodes.has(key);
      nodes.set(key, node);
      if (isNew) {
        order = [...order, key];
        keyListeners.forEach((listener) => listener());
      } else {
        nodeListeners.get(key)?.forEach((listener) => listener());
      }
    },
    remove(key) {
      if (!nodes.has(key)) {
        return;
      }
      nodes.delete(key);
      order = order.filter((entry) => entry !== key);
      keyListeners.forEach((listener) => listener());
    },
    keys: () => order,
    node: (key) => nodes.get(key),
    subscribeKeys(listener) {
      keyListeners.add(listener);
      return () => {
        keyListeners.delete(listener);
      };
    },
    subscribeNode(key, listener) {
      const listeners = nodeListeners.get(key) ?? new Set();
      nodeListeners.set(key, listeners);
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
        if (!listeners.size && nodeListeners.get(key) === listeners) {
          nodeListeners.delete(key);
        }
      };
    },
  };
}

const OverlayContext = createContext(null);

// Each entry subscribes to its own content, so one menu re-rendering never
// re-renders the other overlays.
function OverlayEntry({ store, id }) {
  const subscribe = useMemo(
    () => (listener) => store.subscribeNode(id, listener),
    [store, id],
  );
  const read = () => store.node(id);

  return useSyncExternalStore(subscribe, read, read);
}

/**
 * Provides the overlay layer and renders it above the app. Mount once, high in
 * the tree (the root layout). Its host is pointer-transparent, so only the
 * overlays themselves capture touches.
 */
export function OverlayProvider({ children }) {
  const store = useMemo(createOverlayStore, []);
  const keys = useSyncExternalStore(
    store.subscribeKeys,
    store.keys,
    store.keys,
  );

  return (
    <OverlayContext.Provider value={store}>
      {children}
      <View pointerEvents="box-none" style={styles.host}>
        {keys.map((key) => (
          <OverlayEntry key={key} store={store} id={key} />
        ))}
      </View>
    </OverlayContext.Provider>
  );
}

/**
 * Renders children into the nearest OverlayProvider. Without a provider it
 * renders in place as an absolute layer.
 */
export function Overlay({ children }) {
  const store = useContext(OverlayContext);
  const id = useId();

  // No dependency list on purpose: every render of the owner pushes its
  // latest children, so controlled state inside overlays never lags behind.
  useLayoutEffect(() => {
    store?.set(id, children);
  });

  useLayoutEffect(() => () => store?.remove(id), [store, id]);

  if (store) {
    return null;
  }

  return (
    <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  host: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 1000,
  },
});
