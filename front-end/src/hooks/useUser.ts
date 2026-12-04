import myAxios from "@/libs/myAxios";
import { UserProperties } from "@/types/user.type";
import { message } from "antd";
import { useState } from "react";

const useFetchUserStatic = () => {
  const [dataUser, setDataUser] = useState<UserProperties | null>(null);
  const [isError, setIsError] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(false);

  const fetchDataUser = async () => {
    try {
      setIsLoading(true);
      const res = myAxios.get("/user");
    } catch (error) {
      message.error("Error fetch data user static.");
      console.error("Error fetch data user static: ", error);
    } finally {
      setIsLoading(false);
    }
  };

  return {};
};

export default useFetchUserStatic;
