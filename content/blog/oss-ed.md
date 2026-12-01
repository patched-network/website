---
title: The Brief Case for Open-Sourced EdTech
date: 2026-12-01
---

This blog has been dormant. A great frustration - I have a lot that I'd like to say!

Here I am ripping a band-aid off with a quick highlight of some benefits to open-sourced educational tools, platforms, and curricula. I don't claim that OSS has unique access to any of these properties, but that they come more naturally to OSS than to proprietary commercial efforts. For reference, [Skuilder](https://patched.network/skuilder) ([repo](https://github.com/patched-network/vue-skuilder)) is my open-source framework for building interactive tutoring systems.

## 1. Deduplication via standardized delegation

For persons with a software background, this piece may be obvious. For persons outside of software, projects like Wikipedia are a good way to think about it. Wikipedia has articles per topic, each with many authors who have collaborated over time. Many hands make light work.

If a person is interested in spreading the good word about, say, vacuum cleaners, they don't have to start from scratch. They instead check the existing article and offer corrections or additions. Vacuum cleaners may contain some component widget that is useful to understand, or they may have been invented or produced by specific companies. Luckily for our vacuum cleaner author, those sub-items have their own Wikipedia entries, so they can be linked-out to instead of explained in depth in the vacuum cleaner article. Instead, the vacuum cleaner article can focus on the widget's specific relationship to vacuum cleaners.

Curriculum should work that way also.

A piece of physics curriculum like `physics.free-body-diagrams` should be able to declare mastery dependencies on `math.right-triangle-trig` and `math.pythagoras`, which themselves may have their own prerequisites. A student or teacher can set the `free-body-diagrams` unit as a goal, and the scheduler can reliably backfill missing prerequisites at runtime, according to observed and inferred competencies.

## 2. Full Interleaving

Interleaving is an important tactic in skill development. The basic notion is to mix things up instead of doing a large drilling block on a specific skill. This is effective for two main reasons. First, if you commit to it over the long run, then you effectively build in spaced-repetition style reinforcement of skills, as more and more items compete for practice time. Second, when you encounter mixed content, you are forced to find and "load" the appropriate techniques for the problems at hand, rather than reusing the same one on autopilot.

An interleaved practice session in a math app might look something like this in a middle-school setting:

- Simplify $\frac{18}{24}$
- Solve $3x - 7 = 11$
- What is $15\%$ of $60$?
- Find the area of a triangle with base $8$ and height $5$
- $-4 \times (-6) = \underline{\quad}$
- Round $3.476$ to the nearest tenth, and so on.

But a *generic runtime* for educational content can interleave more freely than any subject-specific app, so it can go a little wilder:

- Factor this polynomial
- Find the mate-in-two
- Balance this chemical reaction
- The capital of France is ____
- Type this passage: The quick brown..., and so on.

The content pipeline that creates Skuilder's study sessions does this natively - with a collection of `StudyContentSource`s, it intentionally interleaves content from different sources, but also allows for an individual source to enforce strictly ordered pieces where that's a requirement (`introduction->check-for-understanding` sequences, for example).

## 3. Legibility and legitimacy

Education, **especially** public education, should be an open process. This touches many areas, but three quick ones:

First, this is true in a **democratic-norms** sense. Curriculum setting is a political act, and like most political acts, it is carried out through a mixture of public discourse, semi-private lobbying, and delegation to some technocratic committee. I think the alignment of curriculum with a population's general civic sense is an important question, and that this question is much clearer with open curriculum. It is clearer still with open curriculum authoring, editing, and dispute mechanisms, but that is for another post.

Second, it is true also in an **equality** sense. Does this software pigeonhole and restrict me unfairly based on information unrelated to, or only tangentially related to, my academic readiness and potential? Data-driven platforms have a tendency to flatten demographic data and launder bias. With open algorithms and curriculum, the decisions of a platform can be scrutinized.

Third, it is true in a **credentialling** sense. Separate from the student benefits of growth and development, education has cultural duties in signaling and gatekeeping. *Does this graduate have any skills* is a legitimate and important question. In chess, you can declare a FIDE rating of 1200, 2000, or 2500, and your level of skill will be immediately understood by other players. The rating system is adversarial and robust. For whatever reasons, schools have drifted away from high-legibility competence signaling, and especially have drifted away from standardized testing.

This is a mistake. The absence of clear standards has created space for some of the shadier diploma mill behaviour to start seeping into secondary schools, as a method for gaming post-secondary entrance. See this recent [Globe and Mail article](https://www.theglobeandmail.com/canada/article-ontario-for-profit-school-system-online-courses-teachers-education/) about for-profit secondary schools in grades-for-purchase schemes. In essence, students who had been receiving failing grades across a variety of subjects in public schools were able to upgrade instantly to excellent grades via the private option. Either a miracle occurred, or the private schools are exploiting the lack of transparency in assessment.

![Grade changes for private high-school students](../img/private-grades.png)

By contrast, open curriculum is legible and transparent. Achieving a specific rating or credential from an open-data platform with adversarial grading is a clear signal.

## 4. Designing for Bitter Lesson Planners

Finally, borrowing somewhat clumsily from Rich Sutton's [Bitter Lesson](http://www.incompleteideas.net/IncIdeas/BitterLesson.html).

There are a thousand and one opinions on how to arrange content, how to bridge gaps, how to respond to observed difficulties. And then there are a million and two ways to implement them in practice. The lesson planner with a *great unifying idea* about how to arrange things is going to be frustrated that the idea fails in edge cases, or doesn't generalize from specific instance to general, or any number of other things.

The best digital curricula are going to be data-driven and iterative rather than designed. Grown instead of built.

This means a couple of things in practice. The first is that your curricular engine wants to be malleable. It should be capable of making small adjustments according to observed outcomes (you'd never guess, but this is a [design goal](https://patched.network/vue-skuilder/extend/navigation-strategies.html#evolutionary-orchestration) for Skuilder). The second is that you need numbers to surface the data and grow a mature curriculum. Work in progress on that front, but I do think that free-as-in-beer solutions that cross a quality threshold can do well for getting numbers.

# And a very brief case against it

It is hard to monetize Open Source software.

On the **active** side of this problem, the first product-grade course that I am building from Skuilder is [LettersPractice](https://letterspractice.com), a parent+child phonics and early literacy application. Like Skuilder, it is open-source under the AGPL, with repo at [https://github.com/patched-network/letterspractice](https://github.com/patched-network/letterspractice). This is truly free to run for end users, but LettersPractice.com is also available as a paid, hosted service, for a $20 one-time-purchase that I think easily covers the hassle of hosting one's own software, and very competitive against the field of incumbents. LettersPractice is also available as a [gift purchase](https://letterspractice.com/gift).

On the **passive** side, many open educational projects have lived on the backs of supporters, especially crowdsourced educational projects. Wikipedia under its large Wikimedia Foundation umbrella is the 800-lb gorilla in this category, but I'd also include the likes of [Lichess.org](https://lichess.org), the free online chess server and suite of training tools, and [Khan Academy](https://www.khanacademy.org/), who did much of their work with the Gates Foundation as a major sponsor.

If any of the above resonates with you, feel free to support the work directly via our [GitHub Sponsors](https://github.com/sponsors/patched-network) link.
