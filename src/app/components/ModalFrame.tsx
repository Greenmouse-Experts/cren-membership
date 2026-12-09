import { useSyncExternalStore, type ReactNode } from "react";
import { FaTimes } from "react-icons/fa";

export interface ModalProps {
  title?: string | undefined;
  children: ReactNode;
  noHead?: boolean | undefined;
}

export interface ModalStore {
  getSnapshot: () => boolean;
  setShow: (next: boolean) => void;
  subscribe: (listener: () => void) => () => void;
}

export default function ModalFrame({
  store,
  title,
  children,
  noHead,
}: ModalProps & { store: ModalStore }) {
  const showModal = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);

  if (!showModal) return null;

  return (
    <div
      className="fixed top-0 left-0 index-30 w-full h-screen flex items-center justify-center bg-[#00000066]"
      onClick={() => store.setShow(false)}
    >
      <div
        className={`rounded shade bg-white ${
          noHead ? "w-11/12 md:w-6/12 lg:w-4/12 xl:w-3/12" : "w-11/12 md:w-8/12 lg:w-6/12 xl:w-5/12"
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {!noHead && (
          <div className="flex items-start justify-between py-3 px-5 bg-[#015907] text-white border-b rounded-t dark:border-gray-600">
            <h3 className="text-xl font-semibold ">{title}</h3>
            <button
              onClick={() => store.setShow(false)}
              type="button"
              className="text-gray-400 bg-transparent hover:bg-gray-200 hover:text-gray-900 rounded-lg text-sm p-1.5 ml-auto inline-flex items-center dark:hover:bg-gray-600 dark:hover:text-white"
              data-modal-hide="defaultModal"
            >
              <FaTimes />
            </button>
          </div>
        )}
        <div className="p-6">{children}</div>
      </div>
    </div>
  );
}
