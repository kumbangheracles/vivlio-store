"use client";
import { BookProps } from "@/types/books.type";
import { Button, Checkbox, message, Modal, Spin } from "antd";
import Image from "next/image";
import { useRouter } from "next/navigation";
import DefaultImage from "../../assets/images/default-img.png";
import { MdDelete } from "react-icons/md";
import useCart from "@/hooks/useCart";
import { Dispatch, SetStateAction, useEffect, useRef, useState } from "react";
import { PropCheck } from ".";
import myAxios from "@/libs/myAxios";
import { ErrorHandler } from "@/helpers/handleError";
import useGlobalLoadingBar from "@/hooks/useGlobalLoadingBar";
interface PropTypes {
  book: BookProps;
  isChecked?: PropCheck[];
  setIsChecked?: Dispatch<SetStateAction<PropCheck[]>>;
  books?: BookProps[];
  quantity?: number;
  setQuantity?: Dispatch<SetStateAction<number>>;
  handleChangeQuantity?: (type?: "add" | "remove", id?: string) => void;
  quantities?: Record<string, number>;
  setQuantities?: React.Dispatch<React.SetStateAction<Record<string, number>>>;
  loadingIds?: boolean;
  loadingCheck?: boolean;
  setLoadingCheck?: Dispatch<SetStateAction<boolean>>;
}

const CartItem = ({
  book,
  isChecked,
  setIsChecked,
  loadingCheck,
  setLoadingCheck,
}: PropTypes) => {
  const router = useRouter();
  const { handlePushRoute } = useGlobalLoadingBar();
  const goToDetail = (id: string) => {
    handlePushRoute(`/book/${id}`);
  };
  const [loading, setLoading] = useState<boolean>(false);
  const [quantity, setQuantity] = useState<number>(
    book?.usercart?.quantity as number,
  );
  const [isCart, setIsCart] = useState<boolean>(book?.isInCart as boolean);
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const isMounted = useRef<boolean>(false);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const { handleAddToCart } = useCart({
    loading,
    setLoading,
    isCart,
    setIsCart,
    bookId: book?.id as string,
  });
  const handleChangeQuantity = (type: "add" | "remove", id?: string) => {
    if (!id) return;

    if (timerRef.current) {
      clearTimeout(timerRef.current);
    }

    const newQty = type === "add" ? quantity + 1 : Math.max(quantity - 1, 1);

    setQuantity(newQty);
    setIsLoading(true);

    timerRef.current = setTimeout(async () => {
      try {
        await myAxios.patch(`/cart/${id}`, { type });
        router.refresh();
      } catch (err) {
        ErrorHandler(err);
      } finally {
        if (isMounted.current) {
          setIsLoading(false);
        }
      }
    }, 600);
  };
  useEffect(() => {
    setIsCart(true);
    if (book.usercart?.quantity === 0) {
      handleChangeQuantity("add", book?.usercart?.id);
    }
  }, [book.usercart?.quantity]);

  const handleCart = () => {
    handleAddToCart();
  };
  useEffect(() => {
    setIsOpen(false);
    router.refresh();
  }, [isCart]);

  useEffect(() => {
    isMounted.current = true;

    return () => {
      isMounted.current = false;

      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };
  }, []);

  return (
    <div className="grid grid-cols-[auto_72px_1fr] items-start gap-x-3 gap-y-3 rounded-xl border border-gray-100 bg-white p-3 shadow-sm transition-colors hover:border-gray-200 sm:grid-cols-[auto_96px_1fr_auto] sm:gap-x-4 sm:p-4">
      {/* Checkbox */}
      <div className="flex h-full items-center self-center">
        <Checkbox
          checked={isChecked?.some((item) => item.id === book.id)}
          onChange={(e) => {
            const checked = e.target.checked;
            setIsLoading(true);

            setTimeout(() => {
              if (checked) {
                setIsChecked?.((prev) => [
                  ...prev,
                  {
                    id: book.id as string,
                    bookTitle: book.title,
                    idCart: book.usercart?.id as string,
                  },
                ]);
              } else {
                setIsChecked?.((prev) =>
                  prev.filter((item) => item.id !== book.id),
                );
              }
              setIsLoading(false);
            }, 300);
          }}
        />
      </div>

      {/* Cover */}
      <button
        type="button"
        className="relative block aspect-[3/4] w-full cursor-pointer overflow-hidden rounded-lg border border-gray-100 bg-gray-100"
        onClick={() => goToDetail(book.id as string)}
        aria-label={`Lihat ${book.title}`}
      >
        <Image
          src={book.images?.[0]?.imageUrl || DefaultImage}
          fill
          sizes="96px"
          className="object-cover"
          alt={`Cart image ${book.title}`}
        />
      </button>

      {/* Info */}
      <div className="flex min-w-0 flex-col gap-1">
        <span className="w-fit rounded bg-gray-100 px-2 py-0.5 text-xs font-medium capitalize text-gray-600">
          {book.book_type}
        </span>
        <button
          type="button"
          className="line-clamp-2 cursor-pointer text-left text-sm font-semibold leading-snug text-gray-900 transition-colors hover:text-blue-600 sm:text-base"
          onClick={() => goToDetail(book.id as string)}
        >
          {book.title}
        </button>
        <strong className="mt-1 text-base font-bold text-gray-900">
          {Number(book.price).toLocaleString("id-ID", {
            style: "currency",
            currency: "IDR",
            minimumFractionDigits: 0,
          })}
        </strong>
      </div>

      {/* Actions */}
      <div className="col-span-3 flex flex-row-reverse items-center justify-between border-t border-gray-100 pt-3 sm:col-span-1 sm:flex-col sm:items-end sm:self-stretch sm:border-t-0 sm:pt-0">
        <button
          type="button"
          className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-lg text-gray-400 transition-colors hover:bg-red-50 hover:text-red-500 disabled:cursor-not-allowed disabled:opacity-50"
          onClick={() => setIsOpen(true)}
          aria-label={`Hapus ${book.title} dari keranjang`}
          disabled={isLoading}
        >
          {isLoading ? <Spin size="small" /> : <MdDelete />}
        </button>

        <div
          className="inline-flex items-center overflow-hidden rounded-lg border border-gray-200"
          aria-label="Jumlah buku"
        >
          <button
            type="button"
            className="flex h-8 w-8 cursor-pointer items-center justify-center text-base text-gray-700 transition-colors hover:bg-gray-100 disabled:cursor-not-allowed disabled:text-gray-300 disabled:hover:bg-transparent"
            onClick={() =>
              handleChangeQuantity("remove", book.usercart?.id as string)
            }
            disabled={isLoading || quantity <= 1}
            aria-label="Kurangi jumlah"
          >
            −
          </button>
          <span className="min-w-10 select-none border-x border-gray-200 px-2 text-center text-sm font-medium leading-8 text-gray-900">
            {quantity}
          </span>
          <button
            type="button"
            className="flex h-8 w-8 cursor-pointer items-center justify-center text-base text-gray-700 transition-colors hover:bg-gray-100 disabled:cursor-not-allowed disabled:text-gray-300 disabled:hover:bg-transparent"
            onClick={() =>
              handleChangeQuantity("add", book.usercart?.id as string)
            }
            disabled={isLoading}
            aria-label="Tambah jumlah"
          >
            +
          </button>
        </div>
      </div>

      <Modal
        open={isOpen}
        onCancel={() => setIsOpen(false)}
        onOk={() => handleCart()}
        title="Hapus dari keranjang"
        centered
        confirmLoading={loading}
      >
        <span>
          Apakah Anda yakin ingin menghapus {book.title} dari keranjang?
        </span>
      </Modal>
    </div>
  );
};

export default CartItem;
