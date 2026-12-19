# Muscle scores

Each score (1-10) is an editorial estimate of how much a muscle works in an exercise. It is not a measurement.

## How they were checked

On 19 December 2026 the scores were compared by script with two open exercise databases,
[free-exercise-db](https://github.com/yuhonas/free-exercise-db) and [wger](https://wger.de). 154 of the 307 exercises at
the time had a match by name. No data was copied; the databases were only used to find disagreements. Many differences
come from their coarser muscle lists. The rest were judged against published EMG research where a study was found.

| Change | Reason |
| --- | --- |
| Deadlift: quads up, glutes and hamstrings down | Spinal erectors and quads were more active than glutes and biceps femoris ([review, 2020](https://pubmed.ncbi.nlm.nih.gov/32107499/)) |
| Hip thrust: lower back added | Spinal erectors came second after the glutes ([review, 2019](https://pmc.ncbi.nlm.nih.gov/articles/PMC6544005)) |
| Step-up: glutes up | Step-ups were in the very high glute activation group ([review, 2020](https://pubmed.ncbi.nlm.nih.gov/32132843/)) |
| Incline bench press: front delts down | Front delts took over only above 45° ([study, 2020](https://pubmed.ncbi.nlm.nih.gov/33049982/)) |
| Barbell and hammer curl: brachioradialis closer together | A supinated grip also loaded the brachioradialis ([study, 2023](https://pubmed.ncbi.nlm.nih.gov/36976950/)) |
| Squats, lunges, leg press: light soleus work added | free-exercise-db lists the calves as a helper in most of these |

## Known limits

- EMG shows muscle activity, not growth, and studies are small and differ in method.
- An [EMG study](https://pubmed.ncbi.nlm.nih.gov/16649890/) measured high lat activity in wheel rollouts. The app leaves the lats out of the ab wheel
  because they brace rather than move the load.
- The front delt score of the flat bench press is kept low on purpose, to show the chest as the target.
- The 48 exercises added on the same day were scored by the same method of estimation; few have their own studies.
