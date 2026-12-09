
export const useSelectIDStore = defineStore('selectID', () => {
  const selectedID = ref<string | null>(null)

  function setSelectedID(id: string | null) {
    selectedID.value = id
  }

  return { selectedID, setSelectedID }
})