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
    <div className="vivlio-cart-item">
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

      <button
        type="button"
        className="vivlio-cart-item__cover"
        onClick={() => goToDetail(book.id as string)}
        aria-label={`Lihat ${book.title}`}
      >
        <Image
          src={book.images?.[0]?.imageUrl || DefaultImage}
          fill
          sizes="96px"
          className="vivlio-cart-item__image"
          alt={`Cart image ${book.title}`}
        />
      </button>

      <div className="vivlio-cart-item__info">
        <span className="vivlio-cart-item__type">{book.book_type}</span>
        <button
          type="button"
          className="vivlio-cart-item__title"
          onClick={() => goToDetail(book.id as string)}
        >
          {book.title}
        </button>
        <strong className="vivlio-cart-item__price">
          {Number(book.price).toLocaleString("id-ID", {
            style: "currency",
            currency: "IDR",
            minimumFractionDigits: 0,
          })}
        </strong>
      </div>

      <div className="vivlio-cart-item__actions">
        <button
          type="button"
          className="vivlio-cart-item__delete"
          onClick={() => setIsOpen(true)}
          aria-label={`Hapus ${book.title} dari keranjang`}
          disabled={isLoading}
        >
          {isLoading ? <Spin size="small" /> : <MdDelete />}
        </button>

        <div className="vivlio-cart-item__quantity" aria-label="Jumlah buku">
          <button
            type="button"
            onClick={() =>
              handleChangeQuantity("remove", book.usercart?.id as string)
            }
            disabled={isLoading || quantity <= 1}
            aria-label="Kurangi jumlah"
          >
            −
          </button>
          <span>{quantity}</span>
          <button
            type="button"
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
