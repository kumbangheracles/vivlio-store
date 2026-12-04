"use client";
import "@ant-design/v5-patch-for-react-19";
import React, { Suspense, type ReactNode } from "react";
import styled, { StyleSheetManager } from "styled-components";
import Footer from "./Footer";
import Navbar from "./Navbar";
import { UserProperties } from "@/types/user.type";

import isPropValid from "@emotion/is-prop-valid";
import { usePathname } from "next/navigation";
import { CategoryProps } from "@/types/category.types";
import { BookProps } from "@/types/books.type";
import { GenreProperties } from "@/types/genre.type";
import { useOverlayStore } from "@/zustand/useOverlay.store";
import MidtransSnapScript from "./MidtransSnapScript";
import GlobalLoading from "./GlobalLoading";
import { useAuth } from "@/hooks/useAuth";
interface LayoutProps {
  children: ReactNode;
  dataUser?: UserProperties | null | undefined;
  isAuthPageTampil?: boolean;
  dataCategories?: CategoryProps[];
  dataCartedBooks?: BookProps[];
  dataGenres?: GenreProperties[];
  dataBooks?: BookProps[];
  allBooks?: BookProps[];
  isAuthenticated?: boolean;
}
const AppLayout: React.FC<LayoutProps> = ({
  children,
  // dataUser,
  dataCategories,
  dataCartedBooks,
  dataGenres,
  dataBooks,
  isAuthenticated,
}) => {
  const pathname = usePathname();
  const { isOverlay, setIsOverlay } = useOverlayStore();
  const isPageAuth = pathname.startsWith("/auth");
  const isResult = pathname.startsWith("/result");
  const { user } = useAuth();

  return (
    <>
      {isAuthenticated && <MidtransSnapScript />}
      <StyleSheetManager shouldForwardProp={isPropValid}>
        {isPageAuth || isResult ? (
          <>{children}</>
        ) : (
          <>
            <WrapperLayout>
              <Navbar
                dataGenres={dataGenres}
                dataUser={user as UserProperties}
                dataCategories={dataCategories}
                dataCartedBooks={dataCartedBooks}
                dataBooks={dataBooks}
              />
              <WrapperChildren>
                <Suspense fallback={<GlobalLoading />}>{children}</Suspense>
                {isOverlay && (
                  <div
                    onClick={() => setIsOverlay(false)}
                    className="inset-0 bg-black/50 transition-opacity duration-300 top-0 left-0 fixed h-screen w-screen z-[40]"
                  ></div>
                )}
              </WrapperChildren>
              <Footer />
            </WrapperLayout>
          </>
        )}
      </StyleSheetManager>
    </>
  );
};

const WrapperLayout = styled.div`
  padding: 0;
  margin: 0;
  box-sizing: border-box;
  position: relative;
`;

interface WrapperProps {
  isMobile?: boolean;
}

const WrapperChildren = styled.div<WrapperProps>`
  min-height: calc(100vh - 72px);
  margin-top: 72px;
  background: var(--color-bg);

  @media (max-width: 639px) {
    margin-top: 56px;
  }
`;

export default AppLayout;
