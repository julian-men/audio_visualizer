import { useEffect, useRef } from 'react'

function BlobImage({ blob, ...props }) {
  const imageRef = useRef(null)
  useEffect(() => {
    const url = URL.createObjectURL(blob)
    imageRef.current.src = url
    return () => URL.revokeObjectURL(url)
  }, [blob])
  return <img ref={imageRef} alt="" {...props} />
}

export default BlobImage
