import { useCallback, useState, useSyncExternalStore } from "react";

import ModalFrame, { type ModalProps, type ModalStore } from "@/app/components/ModalFrame";

export type { ModalProps };

function createModalStore(initial = false): ModalStore {
  let isOpen = initial;
  const listeners = new Set<() => void>();

  return {
    getSnapshot: () => isOpen,
    setShow: (next: boolean) => {
      if (isOpen === next) return;
      isOpen = next;
      listeners.forEach((listener) => listener());
    },
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

const useModal = () => {
  const [store] = useState(createModalStore);
  const [, setModalBusy] = useState(false);

  const showModal = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);

  const setShowModal = useCallback(
    (state: boolean) => {
      store.setShow(state);
    },
    [store],
  );

  const Modal = useCallback(
    ({ title, children, noHead }: ModalProps) => (
      <ModalFrame store={store} title={title} noHead={noHead}>
        {children}
      </ModalFrame>
    ),
    [store],
  );

  return { Modal, showModal, setShowModal, setModalBusy };
};

export default useModal;
