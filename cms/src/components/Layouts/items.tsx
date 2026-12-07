import { DashOutlined, ShopOutlined } from "@ant-design/icons";
import { MenuProps } from "antd";
import { BiSolidCategory } from "react-icons/bi";
import { ImBooks } from "react-icons/im";
import { TbIconsFilled } from "react-icons/tb";
import { FaUsers } from "react-icons/fa6";
import { MdRateReview } from "react-icons/md";
import { PiArticleMediumFill } from "react-icons/pi";

const sidebarItems: MenuProps["items"] = [
  { key: "/", label: "Dashboard", icon: <DashOutlined /> },
  { key: "/category", label: "Categories", icon: <BiSolidCategory /> },
  { key: "/book", label: "Books", icon: <ImBooks /> },
  { key: "/book-reviews", label: "Book Reviews", icon: <MdRateReview /> },
  { key: "/genre", label: "Genres", icon: <TbIconsFilled /> },
  { key: "/user", label: "Users", icon: <FaUsers /> },
  { key: "/article", label: "Articles", icon: <PiArticleMediumFill /> },
  { key: "/transaction", label: "Transactions", icon: <ShopOutlined /> },
];

export default sidebarItems;
