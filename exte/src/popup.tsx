import cssText from "data-text:~style.css"

import "~style.css"

import axios from "axios"
import {
  Bookmark,
  CheckCircle2,
  Hash,
  HelpCircle,
  Layers,
  Link2,
  Loader2,
  Sparkles,
  Star,
  Tag,
  Wand2
} from "lucide-react"
import { useEffect, useState } from "react"
import type { FormEvent } from "react"
import {
  DEFAULT_REVIEW_OPTIONS,
  type ReviewOptions
} from "~features/reviews/review-options"
import { backendUrl } from "~lib/constants"

type ActiveTabView = "loading" | "unsupported" | "site" | "problem" | "error"

const getPlatformFromUrl = (url: string) => {
  try {
    const parsedUrl = new URL(url)
    const hostname = parsedUrl.hostname.toLowerCase()

    if (hostname === "leetcode.com" || hostname === "www.leetcode.com") {
      return "leetcode"
    }

    if (
      hostname === "geeksforgeeks.org" ||
      hostname === "www.geeksforgeeks.org"
    ) {
      return "gfg"
    }
  } catch (error) {
    console.error("Could not identify the active tab URL", error)
  }

  return null
}

const isProblemPage = (url: string) => {
  try {
    return /^\/problems\/[^/]+(?:\/|$)/.test(new URL(url).pathname)
  } catch (error) {
    console.error("Could not check the active problem URL", error)
    return false
  }
}

export const getStyle = () => {
  const style = document.createElement("style")
  style.textContent = cssText
  return style
}

function IndexPopup() {
  // --------------------------------------------------
  // FORM STATE
  // --------------------------------------------------

  const [problemName, setProblemName] = useState("")
  const [problemUrl, setProblemUrl] = useState("")
  const [platform, setPlatform] = useState("")
  const [difficulty, setDifficulty] = useState("")


  const [tagName, setTagName] = useState("")
  const [tagStart, setTagStart] = useState(false)
  const [allTags, setAllTags] = useState<string[]>([])
  const [isFetchingTags, setIsFetchingTags] = useState(false)


  const [yourDifficulty, setYourDifficulty] = useState("")
  const [solveRemark, setSolveRemark] = useState("")
  const [remark, setRemark] = useState("")
  const [tags, setTags] = useState<string[]>([])

  // Revision mode
  const [revisionStatus, setRevisionStatus] = useState("")
  const [reviewOptions, setReviewOptions] = useState<ReviewOptions>(
    DEFAULT_REVIEW_OPTIONS
  )
  const [reviewOptionsError, setReviewOptionsError] = useState("")
  const [isImportant, setIsImportant] = useState(false)
  const [revisionsCompleted, setRevisionsCompleted] = useState(false)
  const [isSavingRevisionFlag, setIsSavingRevisionFlag] = useState(false)

  // --------------------------------------------------
  // LOADING / STATUS
  // --------------------------------------------------

  const [isProblemDataLoaded, setIsProblemDataLoaded] = useState(false)
  const [activeTabView, setActiveTabView] =
    useState<ActiveTabView>("loading")
  const [activeTabId, setActiveTabId] = useState<number | null>(null)

  // Actual API loading state
  const [isLoading, setIsLoading] = useState(false)

  // Backend check
  const [isCheckingSolved, setIsCheckingSolved] = useState(false)

  // Whether question already exists
  const [isAlreadySolved, setIsAlreadySolved] = useState(false)
  const [questionId, setQuestionId] = useState<string | null>(null)
  const [activeRevisionSessionId, setActiveRevisionSessionId] = useState<
    string | null
  >(null)

  useEffect(() => {
    axios
      .get(`${backendUrl}/api/question/review-options`, {
        withCredentials: true
      })
      .then((response) => {
        setReviewOptions(response.data.data)
        setReviewOptionsError("")
      })
      .catch((error) => {
        console.error("Could not load review options:", error)
        setReviewOptionsError(
          "Could not load your saved review labels. The default labels are shown."
        )
      })
  }, [])

  // --------------------------------------------------
  // RELOAD
  // --------------------------------------------------

  const forcePageReload = () => {
    window.location.reload()
  }

  // --------------------------------------------------
  // LOAD ACTIVE TAB
  // --------------------------------------------------

  useEffect(() => {
    const loadActiveTab = async () => {
      const [activeTab] = await chrome.tabs.query({
        active: true,
        lastFocusedWindow: true
      })

      if (!activeTab) {
        setActiveTabView("unsupported")
        return
      }
      if (activeTab.id === undefined || !activeTab.url) {
        setActiveTabView("unsupported")
        return
      }

      setActiveTabId(activeTab.id)
      const activePlatform = getPlatformFromUrl(activeTab.url)

      if (!activePlatform) {
        setActiveTabView("unsupported")
        return
      }

      setPlatform(activePlatform)

      if (!isProblemPage(activeTab.url)) {
        setActiveTabView("site")
        return
      }

      try {
        const problemData = await chrome.tabs.sendMessage(activeTab.id, {
          type: "GET_PROBLEM_DATA"
        })

        if (problemData?.problemUrl) {
          setProblemName(problemData.title ?? "")
          setProblemUrl(problemData.problemUrl)
          setPlatform(problemData.platform ?? "")
          setDifficulty(problemData.difficulty ?? "")
          setIsProblemDataLoaded(true)
          setActiveTabView("problem")
          return
        }

        setActiveTabView("error")
      } catch (error) {
        console.error("Could not read problem data from the active tab", error)
        setActiveTabView("error")
      }
    }

    loadActiveTab().catch((error) => {
      console.error("Could not load the active tab", error)
      setActiveTabView("unsupported")
    })
  }, [])

  // --------------------------------------------------
  // CHECK IF QUESTION IS ALREADY SOLVED
  // --------------------------------------------------

  useEffect(() => {
    if (!problemName || !problemUrl) return

    const checkIfSolved = async () => {
      console.log("Checking whether problem is already solved...")

      setIsCheckingSolved(true)
      setActiveRevisionSessionId(null)

      try {
        const response = await axios.post(
          "http://localhost:5000/api/question/solved",
          {
            title: problemName,
            url: problemUrl
          },
          {
            withCredentials: true
          }
        )

        console.log("Solved response:", response.data)

        const solved = response.data.solved === true
        const needsReactivation = response.data.noMoreRevision === true
        setIsAlreadySolved(solved && !needsReactivation)
        setQuestionId(solved && !needsReactivation ? response.data.questionId ?? null : null)
        setActiveRevisionSessionId(
          solved &&
            !needsReactivation &&
            typeof response.data.revisionSessionId === "string"
            ? response.data.revisionSessionId
            : null
        )
        setIsImportant(response.data.isImportant === true)
        setRevisionsCompleted(response.data.revisionsCompleted === true)

        if (response.data.solved === true) {
          console.log("Problem already solved -> Revision Mode")
        } else {
          console.log("Problem not solved -> Solved Mode")
        }
      } catch (error) {
        console.error("Could not check solved status:", error)

        // Don't accidentally show revision mode
        setIsAlreadySolved(false)
        setActiveRevisionSessionId(null)
      } finally {
        setIsCheckingSolved(false)
      }
    }

    checkIfSolved()
  }, [problemName, problemUrl])

  const updateRevisionFlag = async (
    flag: "isImportant" | "revisionsCompleted",
    value: boolean
  ) => {
    if (!questionId || isSavingRevisionFlag) return

    setIsSavingRevisionFlag(true)
    try {
      await axios.patch(
        "http://localhost:5000/api/question/revision-flags",
        { questionId, [flag]: value },
        { withCredentials: true }
      )
      if (flag === "isImportant") setIsImportant(value)
      else setRevisionsCompleted(value)
    } catch (error) {
      console.error("Failed to update revision status:", error)
      alert(
        axios.isAxiosError(error)
          ? error.response?.data?.message || "Failed to update revision status"
          : "Failed to update revision status"
      )
    } finally {
      setIsSavingRevisionFlag(false)
    }
  }

  // --------------------------------------------------
  // ADD TAG
  // --------------------------------------------------
  const openTagInput = async () => {
    setTagStart(true)
    setIsFetchingTags(true)

    try {
      const response = await axios.get("http://localhost:5000/api/tags", {
        withCredentials: true
      })
      const fetchedTags = Array.isArray(response.data.data)
        ? response.data.data
            .map((tag: { name?: string }) => tag.name?.trim())
            .filter((name: string | undefined): name is string => Boolean(name))
        : []
      setAllTags(fetchedTags)
    } catch (error) {
      console.error("Could not load tags:", error)
    } finally {
      setIsFetchingTags(false)
    }
  }

  const addSelectedTag = (tagName: string) => {
    const trimmedTag = tagName.trim()
    if (!trimmedTag) return

    setTags((currentTags) => {
      if (
        currentTags.some(
          (tag) => tag.toLowerCase() === trimmedTag.toLowerCase()
        )
      ) {
        return currentTags
      }
      return [...currentTags, trimmedTag]
    })
  }

  const saveCustomTag = async () => {
    const trimmedTag = tagName.trim()
    if (!trimmedTag) return

    const existingTag = allTags.find(
      (tag) => tag.toLowerCase() === trimmedTag.toLowerCase()
    )
    if (existingTag) {
      addSelectedTag(existingTag)
      setTagName("")
      return
    }

    try {
      const response = await axios.post(
        "http://localhost:5000/api/tags",
        { tagName: trimmedTag },
        { withCredentials: true }
      )
      const createdTag = response.data.data?.name?.trim() || trimmedTag
      addSelectedTag(createdTag)
      setAllTags((currentTags) => {
        if (
          currentTags.some(
            (tag) => tag.toLowerCase() === createdTag.toLowerCase()
          )
        ) {
          return currentTags
        }
        return [...currentTags, createdTag].sort((a, b) =>
          a.localeCompare(b)
        )
      })
      setTagName("")
    } catch (error) {
      console.error("Could not create tag:", error)
      if (axios.isAxiosError(error)) {
        alert(error.response?.data?.message || "Could not create tag")
      } else {
        alert("Could not create tag")
      }
    }
  }

  const filteredTags = allTags
    .filter((tag) =>
      tag.toLowerCase().includes(tagName.trim().toLowerCase())
    )
    .filter(
      (tag) =>
        !tags.some(
          (selectedTag) => selectedTag.toLowerCase() === tag.toLowerCase()
        )
    )
    .slice(0, 6)

  // --------------------------------------------------
  // SUBMIT
  // --------------------------------------------------

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    // VERY IMPORTANT
    // Prevent normal browser page reload
    e.preventDefault()

    // Don't submit while checking question status
    if (isCheckingSolved) {
      return
    }

    // Don't allow double submission
    if (isLoading) {
      return
    }

    // --------------------------------------------------
    // NATIVE HTML VALIDATION
    // --------------------------------------------------

    const form = e.currentTarget

    if (!form.reportValidity()) {
      return
    }

    // --------------------------------------------------
    // REVISION MODE
    // --------------------------------------------------

    if (isAlreadySolved) {
      console.log("Updating existing problem for revision...")

      setIsLoading(true)

      try {
        const data = {
          questionId,
          name: problemName,
          url: problemUrl,
          revisionExperience: revisionStatus,
          revisionRemark: revisionStatus
            ? reviewOptions.revision.find(
                (option) => option.id === revisionStatus
              )?.label ?? revisionStatus
            : null
        }

        console.log("Revision data:", data)

        const res = activeRevisionSessionId
          ? await axios.post(
              "http://localhost:5000/api/revision-heap/submit",
              {
                revisionSessionId: activeRevisionSessionId,
                revisionExperience: revisionStatus,
                revisionRemark: data.revisionRemark
              },
              { withCredentials: true }
            )
          : await axios.post(
              "http://localhost:5000/api/question/revision",
              data,
              { withCredentials: true }
            )
        await new Promise((resolve) => setTimeout(resolve, 1000))

        console.log("Revision updated successfully")

        forcePageReload()
      } catch (error) {
        console.error("Failed to update revision:", error)

        if (axios.isAxiosError(error)) {
          console.log("Backend error:", error.response?.data)

          alert(error.response?.data?.message || "Failed to update revision")
        } else {
          alert("Something went wrong")
        }
      } finally {
        setIsLoading(false)
      }

      return
    }

    // --------------------------------------------------
    // NORMAL SOLVED MODE
    // --------------------------------------------------

    setIsLoading(true)

    try {
      const data = {
        name: problemName,
        url: problemUrl,
        platform,
        difficulty,
        userDifficulty: yourDifficulty,
        solvedExperience: solveRemark,
        remark,
        solvedRemark:
          reviewOptions.solve.find((option) => option.id === solveRemark)
            ?.label ?? solveRemark,
        tags
      }

      console.log("Sending:", data)

      const res = await axios.post("http://localhost:5000/api/question", data, {
        withCredentials: true
      })

      console.log("Added successfully:", res.data)

      forcePageReload()
    } catch (error) {
      console.error("Failed to add problem:", error)

      if (axios.isAxiosError(error)) {
        console.log("Backend error:", error.response?.data)

        alert(error.response?.data?.message || "Failed to add problem")
      } else {
        alert("Something went wrong")
      }
    } finally {
      setIsLoading(false)
    }
  }

  // --------------------------------------------------
  // UI
  // --------------------------------------------------

  if (activeTabView !== "problem") {
    const openPlatform = (url: string) => {
      chrome.tabs.create({ url }).catch((error) => {
        console.error("Could not open the coding platform", error)
      })
    }

    return (
      <div className="plasmo-w-[340px] plasmo-bg-gradient-to-b plasmo-from-[#0c1017] plasmo-to-[#080a10] plasmo-p-5 plasmo-text-white">
        <h1 className="plasmo-text-[15px] plasmo-font-semibold">Revise DSA</h1>
        <p className="plasmo-mt-2 plasmo-text-[12px] plasmo-text-neutral-300">
          {activeTabView === "loading"
            ? "Checking the active tab..."
            : activeTabView === "error"
              ? "Refresh this problem tab, then open the extension again."
              : activeTabView === "site"
                ? "Open a problem page to save it to your revision sheet."
                : "Open a problem on LeetCode or GeeksforGeeks to get started."}
        </p>
        {activeTabView === "error" && activeTabId !== null && (
          <button
            type="button"
            onClick={() =>
              chrome.tabs.reload(activeTabId).catch((error) => {
                console.error("Could not refresh the active tab", error)
              })
            }
            className="plasmo-mt-4 plasmo-w-full plasmo-rounded-lg plasmo-bg-white/10 plasmo-py-2 plasmo-text-[12px] plasmo-font-medium hover:plasmo-bg-white/15">
            Refresh problem tab
          </button>
        )}
        {activeTabView !== "loading" && (
          <div className="plasmo-mt-4 plasmo-grid plasmo-grid-cols-2 plasmo-gap-2">
            <button
              type="button"
              onClick={() => openPlatform("https://leetcode.com/problemset/")}
              className="plasmo-rounded-lg plasmo-bg-cyan-400 plasmo-py-2 plasmo-text-[11px] plasmo-font-semibold plasmo-text-[#05070d]">
              Open LeetCode
            </button>
            <button
              type="button"
              onClick={() =>
                openPlatform("https://www.geeksforgeeks.org/problems/")
              }
              className="plasmo-rounded-lg plasmo-bg-cyan-400 plasmo-py-2 plasmo-text-[11px] plasmo-font-semibold plasmo-text-[#05070d]">
              Open GFG
            </button>
          </div>
        )}
      </div>
    )
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="plasmo-w-[340px] plasmo-bg-gradient-to-b plasmo-from-[#0c1017] plasmo-to-[#080a10] plasmo-px-4 plasmo-py-4">
      {/* -------------------------------------------------- */}
      {/* HEADER */}
      {/* -------------------------------------------------- */}

      <div className="plasmo-flex plasmo-items-start plasmo-justify-between">
        <div className="plasmo-flex plasmo-items-center plasmo-gap-2.5">
          <div className="plasmo-relative plasmo-w-8 plasmo-h-8 plasmo-rounded-xl plasmo-bg-cyan-400/10 plasmo-border plasmo-border-cyan-400/30 plasmo-flex plasmo-items-center plasmo-justify-center plasmo-shadow-[0_0_14px_-4px_rgba(34,211,238,0.6)]">
            <Bookmark className="plasmo-w-4 plasmo-h-4 plasmo-text-cyan-300" />

            <span className="plasmo-absolute -plasmo-top-0.5 -plasmo-right-0.5 plasmo-w-2 plasmo-h-2 plasmo-bg-cyan-400 plasmo-rounded-full plasmo-shadow-[0_0_5px_1px_rgba(34,211,238,0.9)]" />
          </div>

          <div>
            <h1 className="plasmo-text-white plasmo-font-semibold plasmo-text-[14px] plasmo-leading-tight">
              Revise DSA
            </h1>

            <p className="plasmo-text-neutral-400 plasmo-text-[10.5px] plasmo-leading-tight">
              Capture once. Master forever.
            </p>
          </div>
        </div>

        <HelpCircle className="plasmo-w-3.5 plasmo-h-3.5 plasmo-text-neutral-500 plasmo-mt-1" />
      </div>

      {/* -------------------------------------------------- */}
      {/* STATUS ROW */}
      {/* -------------------------------------------------- */}

      <div className="plasmo-flex plasmo-items-center plasmo-justify-between plasmo-mt-2.5">
        <div className="plasmo-flex plasmo-items-center plasmo-gap-1.5">
          <span className="plasmo-w-1.5 plasmo-h-1.5 plasmo-rounded-full plasmo-bg-cyan-400 plasmo-shadow-[0_0_5px_1px_rgba(34,211,238,0.9)]" />

          <span className="plasmo-text-cyan-300 plasmo-text-[10px] plasmo-font-semibold plasmo-tracking-wider">
            {isCheckingSolved
              ? "CHECKING..."
              : isLoading
                ? "SAVING..."
                : isAlreadySolved
                  ? "REVISION MODE"
                  : "READY TO SAVE"}
          </span>
        </div>

        <span className="plasmo-text-neutral-500 plasmo-text-[10px] plasmo-tracking-wider">
          {isAlreadySolved ? "REVISIT PROBLEM" : "REVISION SHEET"}
        </span>
      </div>
      {reviewOptionsError && (
        <p
          role="alert"
          className="plasmo-mt-2 plasmo-text-[10px] plasmo-text-amber-300">
          {reviewOptionsError}
        </p>
      )}

      {/* -------------------------------------------------- */}
      {/* PROBLEM DETAILS */}
      {/* -------------------------------------------------- */}

      <div className="plasmo-flex plasmo-items-center plasmo-gap-1.5 plasmo-mt-3 plasmo-mb-1.5">
        <Layers className="plasmo-w-3 plasmo-h-3 plasmo-text-cyan-400" />

        <span className="plasmo-text-cyan-300 plasmo-text-[10px] plasmo-font-semibold plasmo-tracking-wider">
          PROBLEM DETAILS
        </span>
      </div>

      <div className="plasmo-rounded-xl plasmo-border plasmo-border-white/10 plasmo-bg-white/[0.02] plasmo-p-2 plasmo-space-y-2">
        {/* Problem Name */}

        <input
          type="text"
          value={problemName}
          disabled={isProblemDataLoaded}
          required
          onChange={(e) => setProblemName(e.target.value)}
          placeholder="Problem name"
          className="plasmo-w-full plasmo-bg-[#12161f] plasmo-border plasmo-border-white/10 plasmo-rounded-lg plasmo-px-3 plasmo-py-1.5 plasmo-text-[12.5px] plasmo-text-white placeholder:plasmo-text-neutral-500 focus:plasmo-outline-none focus:plasmo-border-cyan-400/50"
        />

        {/* Problem URL */}

        <div className="plasmo-relative">
          <Link2 className="plasmo-w-3 plasmo-h-3 plasmo-text-neutral-500 plasmo-absolute plasmo-left-3 plasmo-top-1/2 plasmo--translate-y-1/2" />

          <input
            type="url"
            value={problemUrl}
            disabled={isProblemDataLoaded}
            required
            onChange={(e) => setProblemUrl(e.target.value)}
            placeholder="Problem URL"
            className="plasmo-w-full plasmo-bg-[#12161f] plasmo-border plasmo-border-white/10 plasmo-rounded-lg plasmo-pl-8 plasmo-pr-3 plasmo-py-1.5 plasmo-text-[12.5px] plasmo-text-white placeholder:plasmo-text-neutral-500 focus:plasmo-outline-none focus:plasmo-border-cyan-400/50"
          />
        </div>

        {/* Platform + Difficulty */}

        <div className="plasmo-flex plasmo-gap-2">
          <select
            value={platform}
            disabled={isProblemDataLoaded}
            required
            onChange={(e) => setPlatform(e.target.value)}
            className="plasmo-flex-1 plasmo-bg-[#12161f] plasmo-border plasmo-border-white/10 plasmo-rounded-lg plasmo-px-3 plasmo-py-1.5 plasmo-text-[12.5px] plasmo-text-white plasmo-appearance-none focus:plasmo-outline-none">
            <option value="" disabled>
              Platform
            </option>

            <option value="leetcode">LeetCode</option>
            <option value="gfg">GeeksforGeeks</option>
          </select>

          <select
            value={difficulty}
            disabled={isProblemDataLoaded}
            required
            onChange={(e) => setDifficulty(e.target.value)}
            className="plasmo-flex-1 plasmo-bg-[#12161f] plasmo-border plasmo-border-white/10 plasmo-rounded-lg plasmo-px-3 plasmo-py-1.5 plasmo-text-[12.5px] plasmo-text-white plasmo-appearance-none focus:plasmo-outline-none">
            <option value="" disabled>
              Difficulty
            </option>

            <option value="easy">Easy</option>
            <option value="medium">Medium</option>
            <option value="hard">Hard</option>
          </select>
        </div>
      </div>

      {/* -------------------------------------------------- */}
      {/* NORMAL SOLVED MODE */}
      {/* -------------------------------------------------- */}

      {!isAlreadySolved && (
        <>
          {/* Your level / solve mode */}

          <div className="plasmo-flex plasmo-gap-2 plasmo-mt-3">
            {/* YOUR DIFFICULTY */}

            <div className="plasmo-flex-1">
              <div className="plasmo-flex plasmo-items-center plasmo-gap-1.5 plasmo-mb-1">
                <Sparkles className="plasmo-w-3 plasmo-h-3 plasmo-text-orange-400" />

                <span className="plasmo-text-orange-300 plasmo-text-[10px] plasmo-font-semibold plasmo-tracking-wider">
                  YOUR DIFFICULTY
                </span>
              </div>

              <select
                value={yourDifficulty}
                required
                onChange={(e) => setYourDifficulty(e.target.value)}
                className="plasmo-w-full plasmo-bg-[#12161f] plasmo-border plasmo-border-white/10 plasmo-rounded-lg plasmo-px-3 plasmo-py-1.5 plasmo-text-[12.5px] plasmo-text-white plasmo-appearance-none focus:plasmo-outline-none focus:plasmo-border-orange-400/50">
                <option value="" disabled>
                  How hard?
                </option>

                <option value="easy">Easy</option>
                <option value="medium">Medium</option>
                <option value="hard">Hard</option>
              </select>
            </div>

            {/* HOW DID YOU SOLVE */}

            <div className="plasmo-flex-1">
              <div className="plasmo-flex plasmo-items-center plasmo-gap-1.5 plasmo-mb-1">
                <Wand2 className="plasmo-w-3 plasmo-h-3 plasmo-text-purple-400" />

                <span className="plasmo-text-purple-300 plasmo-text-[10px] plasmo-font-semibold plasmo-tracking-wider">
                  HOW DID YOU SOLVE IT?
                </span>
              </div>

              <select
                value={solveRemark}
                required
                onChange={(e) => setSolveRemark(e.target.value)}
                className="plasmo-w-full plasmo-bg-[#12161f] plasmo-border plasmo-border-white/10 plasmo-rounded-lg plasmo-px-3 plasmo-py-1.5 plasmo-text-[12.5px] plasmo-text-white plasmo-appearance-none focus:plasmo-outline-none focus:plasmo-border-purple-400/50">
                <option value="" disabled>
                  Select closest option
                </option>
                {reviewOptions.solve.map((option) => (
                  <option value={option.id} key={option.id}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* -------------------------------------------------- */}
          {/* WHAT DID YOU LEARN */}
          {/* -------------------------------------------------- */}

          <div className="plasmo-flex plasmo-items-center plasmo-gap-1.5 plasmo-mt-3 plasmo-mb-1.5">
            <Hash className="plasmo-w-3 plasmo-h-3 plasmo-text-emerald-400" />

            <span className="plasmo-text-emerald-300 plasmo-text-[10px] plasmo-font-semibold plasmo-tracking-wider">
              WHAT DID YOU LEARN?
            </span>
          </div>

          <textarea
            value={remark}
            onChange={(e) => setRemark(e.target.value)}
            placeholder="Leave a useful note for your future self..."
            rows={2}
            className="plasmo-w-full plasmo-bg-[#12161f] plasmo-border plasmo-border-white/10 plasmo-rounded-xl plasmo-px-3 plasmo-py-2 plasmo-text-[12.5px] plasmo-text-white placeholder:plasmo-text-neutral-500 focus:plasmo-outline-none focus:plasmo-border-emerald-400/40 plasmo-resize-none"
          />

          {/* -------------------------------------------------- */}
          {/* TOPIC TAGS */}
          {/* -------------------------------------------------- */}

          <div className="plasmo-flex plasmo-items-center plasmo-gap-1.5 plasmo-mt-3 plasmo-mb-1.5">
            <Tag className="plasmo-w-3 plasmo-h-3 plasmo-text-pink-400" />

            <span className="plasmo-text-pink-300 plasmo-text-[10px] plasmo-font-semibold plasmo-tracking-wider">
              TOPIC TAGS
            </span>
          </div>

          <div className="plasmo-flex plasmo-flex-wrap plasmo-gap-1.5 plasmo-rounded-xl plasmo-border plasmo-border-dashed plasmo-border-white/15 plasmo-bg-white/[0.02] plasmo-px-3 plasmo-py-2">
            {tags.map((tag) => (
              <span
                key={tag}
                className="plasmo-flex plasmo-items-center plasmo-gap-1 plasmo-text-[11px] plasmo-border plasmo-border-pink-400/20 plasmo-rounded-full plasmo-px-2 plasmo-py-0.5 plasmo-text-neutral-300">
                {tag}
                <button
                  type="button"
                  onClick={() =>
                    setTags((currentTags) =>
                      currentTags.filter(
                        (currentTag) =>
                          currentTag.toLowerCase() !== tag.toLowerCase()
                      )
                    )
                  }
                  className="plasmo-text-neutral-500 hover:plasmo-text-white"
                  aria-label={`Remove ${tag}`}>
                  x
                </button>
              </span>
            ))}

            {!tagStart ? (
              <button
                type="button"
                onClick={openTagInput}
                disabled={isLoading}
                className="plasmo-flex plasmo-items-center plasmo-gap-1 plasmo-text-[12px] plasmo-text-neutral-400 hover:plasmo-text-neutral-200 disabled:plasmo-opacity-50">
                <span className="plasmo-text-sm plasmo-leading-none">+</span>
                Add tag
              </button>
            ) : (
              <div className="plasmo-relative plasmo-w-full">
                <div className="plasmo-flex plasmo-items-center plasmo-gap-1.5">
                  <input
                    type="text"
                    value={tagName}
                    onChange={(event) => setTagName(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") {
                        event.preventDefault()
                        saveCustomTag()
                      }
                      if (event.key === "Escape") {
                        setTagName("")
                        setTagStart(false)
                      }
                    }}
                    placeholder={
                      isFetchingTags ? "Loading tags..." : "Search or create tag"
                    }
                    autoFocus
                    disabled={isLoading}
                    className="plasmo-min-w-0 plasmo-flex-1 plasmo-h-7 plasmo-rounded-lg plasmo-border plasmo-border-white/10 plasmo-bg-[#12161f] plasmo-px-2 plasmo-text-[11px] plasmo-text-white placeholder:plasmo-text-neutral-500 focus:plasmo-outline-none focus:plasmo-border-pink-400/40"
                  />
                  <button
                    type="button"
                    onClick={saveCustomTag}
                    disabled={isLoading || !tagName.trim()}
                    className="plasmo-h-7 plasmo-rounded-lg plasmo-border plasmo-border-pink-400/30 plasmo-px-2 plasmo-text-[10px] plasmo-text-pink-300 hover:plasmo-bg-pink-400/10 disabled:plasmo-opacity-40">
                    Add
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTagName("")
                      setTagStart(false)
                    }}
                    className="plasmo-h-7 plasmo-w-7 plasmo-rounded-lg plasmo-text-neutral-400 hover:plasmo-text-white"
                    aria-label="Close tag input">
                    x
                  </button>
                </div>

                {tagName.trim() && filteredTags.length > 0 && (
                  <div className="plasmo-mt-1.5 plasmo-flex plasmo-flex-wrap plasmo-gap-1">
                    {filteredTags.map((tag) => (
                      <button
                        type="button"
                        key={tag}
                        onClick={() => {
                          addSelectedTag(tag)
                          setTagName("")
                        }}
                        className="plasmo-rounded-full plasmo-border plasmo-border-white/10 plasmo-bg-white/[0.03] plasmo-px-2 plasmo-py-1 plasmo-text-[10.5px] plasmo-text-neutral-300 hover:plasmo-border-pink-400/30 hover:plasmo-text-pink-200">
                        {tag}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
            
          </div>
        </>
      )}

      {/* -------------------------------------------------- */}
      {/* REVISION MODE */}
      {/* -------------------------------------------------- */}

      {isAlreadySolved && (
        <div className="plasmo-mt-3">
          <div className="plasmo-rounded-xl plasmo-border plasmo-border-purple-400/20 plasmo-bg-purple-400/[0.04] plasmo-p-3">
            <div className="plasmo-flex plasmo-items-center plasmo-gap-2">
              <Wand2 className="plasmo-w-4 plasmo-h-4 plasmo-text-purple-400" />

              <div>
                <p className="plasmo-text-purple-300 plasmo-text-[11px] plasmo-font-semibold plasmo-tracking-wider">
                  REVISION MODE
                </p>

                <p className="plasmo-text-neutral-400 plasmo-text-[10px] plasmo-mt-0.5">
                  You have already solved this problem.
                </p>
              </div>
            </div>

            <div className="plasmo-mt-3">
              <div className="plasmo-mb-2">
                <p className="plasmo-text-neutral-500 plasmo-text-[9px] plasmo-uppercase plasmo-tracking-wider">
                  What happened this time?
                </p>

                <p className="plasmo-text-[10px] plasmo-text-white/35 plasmo-mt-0.5">
                  Affects revision priority
                </p>
              </div>

              <select
                value={revisionStatus}
                required
                onChange={(e) => setRevisionStatus(e.target.value)}
                className="
                  plasmo-w-full
                  plasmo-h-10
                  plasmo-bg-[#12161f]
                  plasmo-border
                  plasmo-border-white/10
                  plasmo-rounded-xl
                  plasmo-px-3
                  plasmo-text-[12px]
                  plasmo-text-white
                  plasmo-appearance-none
                  focus:plasmo-outline-none
                  focus:plasmo-border-purple-400/50
                  plasmo-cursor-pointer
                ">
                <option value="" disabled>
                  Select what happened
                </option>
                {reviewOptions.revision.map((option) => (
                  <option value={option.id} key={option.id}>
                    {option.label}
                  </option>
                ))}
              </select>

              <div className="plasmo-grid plasmo-grid-cols-2 plasmo-gap-2 plasmo-mt-2">
                <button
                  type="button"
                  disabled={isSavingRevisionFlag || isLoading}
                  onClick={() =>
                    updateRevisionFlag("isImportant", !isImportant)
                  }
                  aria-pressed={isImportant}
                  className={`plasmo-flex plasmo-items-center plasmo-justify-center plasmo-gap-1.5 plasmo-rounded-lg plasmo-border plasmo-px-2 plasmo-py-2 plasmo-text-[10px] disabled:plasmo-opacity-50 ${
                    isImportant
                      ? "plasmo-border-amber-400/50 plasmo-bg-amber-400/10 plasmo-text-amber-200"
                      : "plasmo-border-white/10 plasmo-bg-white/[0.02] plasmo-text-neutral-300"
                  }`}>
                  <Star className="plasmo-h-3.5 plasmo-w-3.5" />
                  {isImportant ? "Marked very important" : "Very important"}
                </button>
                <button
                  type="button"
                  disabled={isSavingRevisionFlag || isLoading}
                  onClick={() =>
                    updateRevisionFlag("revisionsCompleted", !revisionsCompleted)
                  }
                  aria-pressed={revisionsCompleted}
                  className={`plasmo-flex plasmo-items-center plasmo-justify-center plasmo-gap-1.5 plasmo-rounded-lg plasmo-border plasmo-px-2 plasmo-py-2 plasmo-text-[10px] disabled:plasmo-opacity-50 ${
                    revisionsCompleted
                      ? "plasmo-border-emerald-400/50 plasmo-bg-emerald-400/10 plasmo-text-emerald-200"
                      : "plasmo-border-white/10 plasmo-bg-white/[0.02] plasmo-text-neutral-300"
                  }`}>
                  <CheckCircle2 className="plasmo-h-3.5 plasmo-w-3.5" />
                  {revisionsCompleted
                    ? "Revisions complete"
                    : "No more revisions needed"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* -------------------------------------------------- */}
      {/* SUBMIT */}
      {/* -------------------------------------------------- */}

      <button
        type="submit"
        disabled={isCheckingSolved || isLoading}
        className="
          plasmo-w-full
          plasmo-flex
          plasmo-items-center
          plasmo-justify-center
          plasmo-gap-2
          plasmo-mt-3.5
          plasmo-py-2
          plasmo-rounded-full
          plasmo-font-semibold
          plasmo-text-[13px]
          plasmo-text-[#05070d]
          plasmo-bg-gradient-to-r
          plasmo-from-cyan-400
          plasmo-to-cyan-300
          disabled:plasmo-opacity-50
          disabled:plasmo-cursor-not-allowed
        ">
        {isCheckingSolved ? (
          <>
            <Loader2 className="plasmo-w-3.5 plasmo-h-3.5 plasmo-animate-spin" />
            Checking...
          </>
        ) : isLoading ? (
          <>
            <Loader2 className="plasmo-w-3.5 plasmo-h-3.5 plasmo-animate-spin" />
            {isAlreadySolved ? "Updating..." : "Adding..."}
          </>
        ) : (
          <>
            <Bookmark className="plasmo-w-3.5 plasmo-h-3.5" />

            {isAlreadySolved ? "Update Revision" : "Add to ReviseDsa"}
          </>
        )}
      </button>

      {/* -------------------------------------------------- */}
      {/* FOOTER */}
      {/* -------------------------------------------------- */}

      <p className="plasmo-text-center plasmo-text-neutral-500 plasmo-text-[9.5px] plasmo-mt-2">
        You can edit this entry anytime from your revision sheet.
      </p>
    </form>
  )
}

export default IndexPopup
