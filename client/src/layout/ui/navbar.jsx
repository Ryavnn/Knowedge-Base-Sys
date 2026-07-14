

import { Input } from "@/components/ui/input"


const Navbar = () => {

  return (
    <>
      <div className="h-15 w-full border p-4 flex flex-row items-center justify-between">

        <Input type="search" placeholder="Search"/>

      </div>
    </>
  );
}

export default Navbar