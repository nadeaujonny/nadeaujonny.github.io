# =====================================================================
#  AI and Jobs: Are the most AI-exposed jobs the higher-paying ones,
#  and is AI actually being used in them yet?
#
#  COM SCI X 450.2 Exploratory Data Analysis and Visualization (Fall 2026)
#  Final Group Project (team of four). Data work, this R file and charts: Jonny Nadeau
#
#  This file walks through the whole project from raw data to every number
#  and chart in our presentation. Run it top to bottom.
#
#  PART A  cleans each of our four raw datasets and saves a cleaned CSV
#  PART B  loads the four cleaned CSVs, merges them, and runs the analysis
#
#  If you only have the cleaned CSVs (Data_clean folder), just run the whole
#  file: Part A is skipped automatically and Part B runs from those four files.
#  Set your working directory to the folder that holds Data_clean/ first.
#
#  Data sources (one unit = one U.S. occupation, identified by its SOC code)
#   1. AI exposure       Felten, Raj & Seamans (2021, 2023), github.com/AIOE-Data/AIOE
#   2. Wages and jobs    U.S. Bureau of Labor Statistics, OEWS national, May 2025
#   3. Actual AI usage   Anthropic Economic Index (labor market impacts release, 2026)
#   4. Education level   O*NET 31.0 database, U.S. Department of Labor
# =====================================================================


# ---------------------------------------------------------------------
# 0. SETUP
# ---------------------------------------------------------------------

# Point R at the project folder (the folder that holds Data/ and Data_clean/).
# Change this path if your copy lives somewhere else.
if (dir.exists("C:/UCLA_Extension/450.2/Group_Project")) {
  setwd("C:/UCLA_Extension/450.2/Group_Project")
}

# Packages. Install any you are missing with install.packages("name").
library(readxl)    # read Excel files
library(dplyr)     # data cleaning and merging
library(tidyr)     # reshaping
library(ggplot2)   # charts
library(ggrepel)   # chart labels that don't overlap
library(scales)    # dollar and percent axis labels
library(cluster)   # clustering helpers

dir.create("Data_clean", showWarnings = FALSE)
dir.create("Charts", showWarnings = FALSE)

# One color for each idea, used the same way on every slide
col_blue   <- "steelblue"      # main series / bachelor's degree typical
col_orange <- "darkorange2"    # comparison series / no degree typical
col_aqua   <- "seagreen"
col_yellow <- "goldenrod"
col_gray   <- "gray60"
col_ink    <- "gray20"

# One chart style for all our graphs: ggplot's theme_bw with bigger, bold titles
theme_proj <- theme_bw(base_size = 14) +
  theme(
    plot.title       = element_text(face = "bold"),
    plot.caption     = element_text(color = "gray40", hjust = 0),
    panel.grid.minor = element_blank(),
    legend.position  = "top",
    legend.title     = element_blank()
  )

# Save each chart to the Charts folder as a PNG (these go into our slides)
save_chart <- function(plot, name, w = 10, h = 5.6) {
  ggsave(file.path("Charts", name), plot, width = w, height = h, dpi = 200)
}


# =====================================================================
# PART A. CLEAN EACH RAW DATASET
# =====================================================================
# Part A needs the raw files in the Data/ folder. If that folder isn't
# here (for example, you only downloaded the cleaned CSVs), Part A is
# skipped and the script goes straight to Part B.

if (!dir.exists("Data")) {
  message("No raw Data/ folder found: skipping Part A, using Data_clean/ CSVs.")
} else {

# ---------------------------------------------------------------------
# A1. AI EXPOSURE (Felten, Raj & Seamans)
# ---------------------------------------------------------------------
# Three spreadsheets from the same research team, each with 774 occupations
# and only 3 columns (code, title, score). On its own each one would fail
# the "4+ variables" rule, so we combine the three exposure measures into
# one dataset with 5 variables:
#   aioe      overall exposure to AI (2021 paper)
#   lm_aioe   exposure to language models like ChatGPT/Claude (2023 paper)
#   img_aioe  exposure to image-generation AI (2023 paper)
# Scores are standardized: 0 = average occupation, higher = more exposed.

aioe_raw <- read_excel("Data/1_AI_Exposure_Felten/AIOE_DataAppendix.xlsx", sheet = "Appendix A")
lm_raw   <- read_excel("Data/1_AI_Exposure_Felten/Language Modeling AIOE and AIIE.xlsx", sheet = "LM AIOE")
img_raw  <- read_excel("Data/1_AI_Exposure_Felten/Image Generation AIOE and AIIE.xlsx", sheet = "IG AIOE")

exposure_2010 <- aioe_raw %>%
  rename(soc_2010 = `SOC Code`, title_2010 = `Occupation Title`, aioe = AIOE) %>%
  left_join(lm_raw  %>% select(soc_2010 = `SOC Code`, lm_aioe  = `Language Modeling AIOE`), by = "soc_2010") %>%
  left_join(img_raw %>% select(soc_2010 = `SOC Code`, img_aioe = `Image Generation AIOE`), by = "soc_2010")

nrow(exposure_2010)            # 774 occupations
colSums(is.na(exposure_2010))  # no missing scores

# The exposure scores use the 2010 SOC codes, but BLS now uses 2018 codes.
# About 100 codes changed between versions, so a direct merge would drop them.
# The official BLS crosswalk maps each 2010 code to its 2018 code(s).
# If several 2010 codes became one 2018 code, we average their scores.
crosswalk <- read_excel("Data/2_Wages_BLS_OEWS/soc_2010_to_2018_crosswalk.xlsx", skip = 8) %>%
  select(soc_2010 = `2010 SOC Code`, soc_2018 = `2018 SOC Code`, title_2018 = `2018 SOC Title`) %>%
  filter(!is.na(soc_2010), !is.na(soc_2018))

exposure <- exposure_2010 %>%
  inner_join(crosswalk, by = "soc_2010", relationship = "many-to-many") %>%
  group_by(soc = soc_2018) %>%
  summarise(
    title    = first(title_2018),
    aioe     = mean(aioe),
    lm_aioe  = mean(lm_aioe),
    img_aioe = mean(img_aioe),
    n_2010_codes = n_distinct(soc_2010),
    .groups = "drop"
  )

nrow(exposure)   # occupations after converting to 2018 codes
write.csv(exposure, "Data_clean/exposure_clean.csv", row.names = FALSE)


# ---------------------------------------------------------------------
# A2. WAGES AND EMPLOYMENT (BLS OEWS, May 2025)
# ---------------------------------------------------------------------
# The national file has one row per occupation at several levels of detail
# (major group, minor group, broad, detailed). We keep the 830 detailed rows.
# BLS shows "*" when a wage can't be published; as.numeric() turns those
# into NA. Very high wages can be top-coded as "#"; these also become NA.

wages_raw <- read_excel("Data/2_Wages_BLS_OEWS/oesm25nat/national_M2025_dl.xlsx")

wages <- wages_raw %>%
  filter(O_GROUP == "detailed") %>%
  transmute(
    soc          = OCC_CODE,
    title_bls    = OCC_TITLE,
    major_code   = substr(OCC_CODE, 1, 2),
    total_emp    = suppressWarnings(as.numeric(TOT_EMP)),
    median_wage  = suppressWarnings(as.numeric(A_MEDIAN)),
    mean_wage    = suppressWarnings(as.numeric(A_MEAN)),
    wage_p10     = suppressWarnings(as.numeric(A_PCT10)),
    wage_p90     = suppressWarnings(as.numeric(A_PCT90))
  )

nrow(wages)                     # 830 detailed occupations
sum(is.na(wages$median_wage))   # median wage not published for a handful
write.csv(wages, "Data_clean/wages_clean.csv", row.names = FALSE)


# ---------------------------------------------------------------------
# A3. ACTUAL AI USAGE (Anthropic Economic Index)
# ---------------------------------------------------------------------
# observed_exposure (Massenkoff & McCrory, 2026): of the tasks in a job that
# AI could theoretically speed up, the share that actually show up in
# automated, work-related use of Claude. Augmentative use counts half,
# and tasks are weighted by how much of the job they take up. 0 to 1.
#
# That file has only 3 columns, so we add task-level detail from the same
# Anthropic release: each O*NET task's "penetration" (how much of that task
# shows up in Claude usage). We match tasks to occupations by task text,
# then summarize per occupation.

usage_jobs  <- read.csv("Data/3_AI_Usage_Anthropic/AEI_job_exposure.csv")
task_pen    <- read.csv("Data/3_AI_Usage_Anthropic/AEI_task_penetration.csv")
task_list   <- read.csv("Data/3_AI_Usage_Anthropic/AEI_onet_task_statements.csv", check.names = FALSE)

task_pen  <- task_pen %>% mutate(task_key = tolower(trimws(task))) %>% distinct(task_key, .keep_all = TRUE)
task_list <- task_list %>% mutate(task_key = tolower(trimws(Task)),
                                  soc = substr(`O*NET-SOC Code`, 1, 7))   # 15-1252.00 -> 15-1252

task_summary <- task_list %>%
  left_join(task_pen %>% select(task_key, penetration), by = "task_key") %>%
  group_by(soc) %>%
  summarise(
    n_tasks               = n(),
    share_tasks_matched   = mean(!is.na(penetration)),
    share_tasks_used      = mean(penetration > 0, na.rm = TRUE),
    mean_task_penetration = mean(penetration, na.rm = TRUE),
    .groups = "drop"
  )

usage <- usage_jobs %>%
  rename(soc = occ_code, title_aei = title) %>%
  left_join(task_summary, by = "soc")

nrow(usage)                        # occupations in the usage data
mean(usage$observed_exposure == 0) # share with no observed AI usage
write.csv(usage, "Data_clean/usage_clean.csv", row.names = FALSE)


# ---------------------------------------------------------------------
# A4. EDUCATION (O*NET 31.0)
# ---------------------------------------------------------------------
# Two O*NET files describe how much preparation a job needs:
#  * Job Zones: every occupation gets a 1-5 preparation level. O*NET defines
#    Zone 4 as "most of these occupations require a four-year bachelor's
#    degree" and Zone 5 as needing graduate school. It covers almost every
#    occupation, so we use it for our yes/no degree variable.
#  * Education: workers report the education their job requires, on 12
#    levels (6 = bachelor's). We turn it into the percent saying a bachelor's
#    or higher is required. O*NET hasn't surveyed every occupation, so this
#    one has some missing values. It agrees with the Job Zone version for
#    96% of the occupations that have both.
# O*NET splits some occupations into 8-digit sub-codes (15-1252.00); we
# average them back to the 6-digit SOC code the other datasets use.

edu_raw   <- read_excel("Data/4_Education_ONET/ONET31_Education.xlsx")
edu_cats  <- read_excel("Data/4_Education_ONET/ONET31_Education_Categories.xlsx")
zones_raw <- read_excel("Data/4_Education_ONET/ONET31_Job_Zones.xlsx")

edu_labels <- edu_cats %>%
  filter(`Scale ID` == "RL") %>%
  transmute(Category, typical_education = case_when(
    Category <= 1 ~ "Less than high school",
    Category == 2 ~ "High school",
    Category %in% 3:5 ~ "Certificate, some college, or associate's",
    Category == 6 ~ "Bachelor's",
    TRUE ~ "Graduate or professional"))

edu_by_soc <- edu_raw %>%
  filter(`Scale ID` == "RL") %>%
  group_by(onet_code = `O*NET-SOC Code`) %>%
  summarise(
    pct_bachelors_plus = min(100, sum(`Data Value`[Category >= 6])),   # rounding can sum past 100
    modal_category     = Category[which.max(`Data Value`)],
    .groups = "drop"
  ) %>%
  left_join(edu_labels, by = c("modal_category" = "Category")) %>%
  mutate(soc = substr(onet_code, 1, 7)) %>%
  group_by(soc) %>%
  summarise(pct_bachelors_plus = mean(pct_bachelors_plus),
            typical_education  = first(typical_education), .groups = "drop")

education <- zones_raw %>%
  transmute(soc = substr(`O*NET-SOC Code`, 1, 7), title_onet = Title, job_zone = `Job Zone`) %>%
  group_by(soc) %>%
  summarise(title_onet   = first(title_onet),
            job_zone     = mean(job_zone),
            n_onet_codes = n(), .groups = "drop") %>%
  left_join(edu_by_soc, by = "soc") %>%
  mutate(degree_typical = ifelse(round(job_zone) >= 4, "Bachelor's or higher", "No degree typical"))

nrow(education)
write.csv(education, "Data_clean/education_clean.csv", row.names = FALSE)

}  # end of Part A


# =====================================================================
# PART B. MERGE AND ANALYZE (runs from the four cleaned CSVs)
# =====================================================================

exposure  <- read.csv("Data_clean/exposure_clean.csv")
wages     <- read.csv("Data_clean/wages_clean.csv")
usage     <- read.csv("Data_clean/usage_clean.csv")
education <- read.csv("Data_clean/education_clean.csv")

# ---------------------------------------------------------------------
# B1. MERGE ON SOC CODE
# ---------------------------------------------------------------------
# Step 1 (our required merge): exposure + wages. Inner join keeps only
#   occupations that have BOTH an exposure score and BLS wage data.
# Step 2: add actual usage (left join, so no occupation is dropped here).
# Step 3: add education (left join).

step1 <- inner_join(exposure, wages, by = "soc")
step2 <- left_join(step1, usage %>% select(-title_aei), by = "soc")
jobs  <- left_join(step2, education, by = "soc")

merge_counts <- data.frame(
  step = c("Exposure scores (2018 codes)", "BLS detailed occupations",
           "Merged: exposure + wages", "  ...with usage data", "  ...with education data"),
  rows = c(nrow(exposure), nrow(wages), nrow(step1),
           sum(!is.na(jobs$observed_exposure)), sum(!is.na(jobs$job_zone)))
)
merge_counts

# Which BLS occupations had no exposure score? (reported on the cleaning slide)
unmatched_bls <- anti_join(wages, exposure, by = "soc")
nrow(unmatched_bls)
head(unmatched_bls$title_bls, 10)

# ---------------------------------------------------------------------
# B2. MISSING DATA AND NEW VARIABLES
# ---------------------------------------------------------------------
colSums(is.na(jobs[, c("lm_aioe", "median_wage", "observed_exposure", "job_zone", "pct_bachelors_plus")]))

# Listwise deletion: keep occupations that have all four key variables
# (exposure, median wage, observed usage, job zone). Only a few dozen drop:
# suppressed BLS wages and a handful of codes missing from the usage or
# O*NET files. pct_bachelors_plus stays as an extra variable with some NAs.
analysis <- jobs %>%
  filter(!is.na(median_wage), !is.na(observed_exposure), !is.na(job_zone)) %>%
  mutate(
    wage_k          = median_wage / 1000,
    log_wage        = log(median_wage),
    any_usage       = as.integer(observed_exposure > 0),
    usage_status    = ifelse(any_usage == 1, "AI use observed", "No AI use observed"),
    exposure_group  = cut(lm_aioe,
                          breaks = quantile(lm_aioe, c(0, .25, .75, 1)),
                          labels = c("Low exposure (bottom 25%)", "Middle 50%", "High exposure (top 25%)"),
                          include.lowest = TRUE),
    degree          = as.integer(degree_typical == "Bachelor's or higher"),
    degree_typical  = factor(degree_typical, levels = c("No degree typical", "Bachelor's or higher"))
  )

nrow(analysis)

# Major occupation groups (first two digits of the SOC code)
major_names <- c(
  "11"="Management", "13"="Business & Finance", "15"="Computer & Math",
  "17"="Architecture & Engineering", "19"="Science", "21"="Social Service",
  "23"="Legal", "25"="Education", "27"="Arts & Media", "29"="Healthcare Practitioners",
  "31"="Healthcare Support", "33"="Protective Service", "35"="Food Service",
  "37"="Cleaning & Grounds", "39"="Personal Care", "41"="Sales",
  "43"="Office & Admin", "45"="Farming & Fishing", "47"="Construction",
  "49"="Installation & Repair", "51"="Production", "53"="Transportation")
analysis$major_group <- major_names[sprintf("%02d", as.integer(analysis$major_code))]

# ---------------------------------------------------------------------
# B3. SUMMARY STATISTICS FOR EVERY VARIABLE WE USE
# ---------------------------------------------------------------------
summ <- function(x) c(n = sum(!is.na(x)), mean = mean(x, na.rm = TRUE), sd = sd(x, na.rm = TRUE),
                      min = min(x, na.rm = TRUE), median = median(x, na.rm = TRUE), max = max(x, na.rm = TRUE))
summary_table <- as.data.frame(t(sapply(analysis[, c("lm_aioe", "aioe", "img_aioe", "median_wage", "total_emp",
                                                     "observed_exposure", "share_tasks_used",
                                                     "pct_bachelors_plus", "job_zone")], summ)))
round(summary_table, 3)
write.csv(round(summary_table, 3), "Data_clean/summary_statistics.csv")

# Categorical variables
table(analysis$degree_typical)
table(analysis$usage_status)
table(analysis$exposure_group)

# Outliers: median wages more than 1.5 IQR above the 3rd quartile.
# We KEEP these. They are real, well-measured jobs (doctors, executives,
# pilots), and they matter for a question about pay. We use log(wage) in
# the regressions so they don't dominate the fit.
q <- quantile(analysis$median_wage, c(.25, .75)); iqr <- diff(q)
wage_outliers <- analysis %>% filter(median_wage > q[2] + 1.5 * iqr) %>% arrange(desc(median_wage))
nrow(wage_outliers)
head(wage_outliers$title, 8)

# Distributions (histograms) for the three key variables
dist_long <- bind_rows(
  data.frame(variable = "Exposure to language models (score)", value = analysis$lm_aioe),
  data.frame(variable = "Median wage ($1,000s)", value = analysis$wage_k),
  data.frame(variable = "Observed AI usage (share of tasks)", value = analysis$observed_exposure))
dist_long$variable <- factor(dist_long$variable, levels = unique(dist_long$variable))

p_dist <- ggplot(dist_long, aes(value)) +
  geom_histogram(bins = 30, fill = col_blue, color = "white", linewidth = 0.3) +
  facet_wrap(~ variable, scales = "free", ncol = 3) +
  labs(title = "Exposure splits jobs into two humps; wages and AI use are right-skewed",
       subtitle = paste0(nrow(analysis), " occupations. Over half show zero observed AI usage so far."),
       x = NULL, y = "Number of occupations") +
  theme_proj + theme(strip.text = element_text(size = 12.5, face = "bold", color = col_ink))
p_dist
save_chart(p_dist, "02_distributions.png", w = 12, h = 5)

# Correlations between the numeric variables (corrgram from class).
# The chart in the deck is a ggplot version of the same matrix.
num_vars <- analysis %>% select(`LM exposure` = lm_aioe, `AI exposure` = aioe, `Image exposure` = img_aioe,
                                `Log wage` = log_wage, `Observed usage` = observed_exposure,
                                `Tasks used` = share_tasks_used, `% bachelor's+` = pct_bachelors_plus,
                                `Job zone` = job_zone)
cor_mat <- cor(num_vars, use = "pairwise.complete.obs")
round(cor_mat, 2)
if (requireNamespace("corrgram", quietly = TRUE)) {
  corrgram::corrgram(num_vars, order = FALSE, lower.panel = corrgram::panel.shade,
                     upper.panel = corrgram::panel.cor, main = "Correlations between our variables")
}
cor_long <- as.data.frame(as.table(cor_mat))
p_cor <- ggplot(cor_long, aes(Var1, Var2, fill = Freq)) +
  geom_tile(color = "white", linewidth = 1) +
  geom_text(aes(label = sprintf("%.2f", Freq)), size = 4.2, color = col_ink) +
  scale_fill_gradient2(low = col_orange, mid = "white", high = col_blue, midpoint = 0, limits = c(-1, 1),
                       name = "Correlation") +
  labs(title = "Exposure, pay, and education all move together",
       subtitle = "Pearson correlations across occupations", x = NULL, y = NULL) +
  theme_proj + theme(axis.text.x = element_text(angle = 30, hjust = 1), panel.grid = element_blank(),
                   legend.position = "right", legend.title = element_text(size = 12))
p_cor
save_chart(p_cor, "03_correlations.png", w = 10, h = 7)


# ---------------------------------------------------------------------
# B4. SQ1: DO MORE AI-EXPOSED OCCUPATIONS PAY MORE?
# ---------------------------------------------------------------------
# Wages are right-skewed, so we model log(median wage). A slope b means
# each +1 point of exposure goes with about (e^b - 1) x 100% higher pay.
m1 <- lm(log_wage ~ lm_aioe, data = analysis)
summary(m1)
b1 <- coef(m1)[2]
pct_per_point <- (exp(b1) - 1) * 100
pct_per_point
cor(analysis$lm_aioe, analysis$log_wage)

label_jobs <- c("Software Developers", "Lawyers", "Chief Executives", "Cashiers", "Dishwashers",
                "Registered Nurses", "Customer Service Representatives", "Construction Laborers",
                "Financial and Investment Analysts")
lab1 <- analysis %>% filter(title_bls %in% label_jobs)

p_sq1 <- ggplot(analysis, aes(lm_aioe, median_wage)) +
  geom_point(color = col_blue, alpha = 0.45, size = 2.2) +
  geom_smooth(method = "lm", formula = y ~ x, color = col_ink, linewidth = 1, se = TRUE, fill = "gray80") +
  geom_text_repel(data = lab1, aes(label = title_bls), size = 3.9, color = col_ink,
                  min.segment.length = 0, box.padding = 0.5, seed = 1) +
  scale_y_log10(labels = dollar_format(scale = 1/1000, suffix = "K", accuracy = 1), breaks = c(30000, 50000, 100000, 200000, 400000)) +
  annotate("label", x = min(analysis$lm_aioe), y = 420000, hjust = 0, size = 4.6, label.size = 0,
           fill = "white", color = col_ink,
           label = sprintf("Each +1 point of exposure: about %.0f%% higher median pay\nR\u00b2 = %.2f, p < 0.001",
                           pct_per_point, summary(m1)$r.squared)) +
  labs(title = "The more exposed a job is to AI, the more it tends to pay",
       x = "Theoretical exposure to language models (0 = average job)",
       y = "Median annual wage (log scale)",
       caption = "Sources: Felten, Raj & Seamans (2023); BLS OEWS May 2025") +
  theme_proj
p_sq1
save_chart(p_sq1, "04_sq1_exposure_vs_wage.png")


# ---------------------------------------------------------------------
# B5. SQ2: DOES EDUCATION CHANGE THAT RELATIONSHIP? (interaction)
# ---------------------------------------------------------------------
# wage_k = b0 + b1*exposure + b2*degree + b3*exposure*degree
#   b1 = slope for jobs where no degree is typical
#   b1 + b3 = slope for jobs where a bachelor's or higher is typical
m2 <- lm(wage_k ~ lm_aioe * degree, data = analysis)
summary(m2)
cf2 <- coef(m2)
slope_no_degree <- cf2["lm_aioe"]
slope_degree    <- cf2["lm_aioe"] + cf2["lm_aioe:degree"]
c(slope_no_degree, slope_degree)

p_sq2 <- ggplot(analysis, aes(lm_aioe, wage_k, color = degree_typical)) +
  geom_point(alpha = 0.4, size = 2) +
  geom_smooth(method = "lm", formula = y ~ x, se = FALSE, linewidth = 1.4) +
  scale_color_manual(values = c("No degree typical" = col_orange, "Bachelor's or higher" = col_blue)) +
  scale_y_continuous(labels = dollar_format(suffix = "K")) +
  coord_cartesian(ylim = c(20, 250)) +
  annotate("label", x = 1.15, y = 215, hjust = 1, size = 4.3, label.size = 0, fill = "white", color = col_ink,
           label = sprintf("No degree typical: %+.1fK per point (not significant)\nBachelor's or higher: %+.1fK per point (p < 0.001)",
                           slope_no_degree, slope_degree)) +
  labs(title = "Within each education level, more exposure does not mean more pay",
       subtitle = "Each line is a separate regression fit; interaction model wage ~ exposure \u00d7 degree",
       x = "Theoretical exposure to language models (0 = average job)",
       y = "Median annual wage",
       caption = "Degree typical = O*NET Job Zone 4 or 5 (most of these jobs require a bachelor's or higher)") +
  theme_proj
p_sq2
save_chart(p_sq2, "05_sq2_interaction.png")


# ---------------------------------------------------------------------
# B6. SQ3: HIGH VS. LOW EXPOSURE (t-test and proportion test)
# ---------------------------------------------------------------------
hl <- analysis %>% filter(exposure_group != "Middle 50%") %>% droplevels()
tt <- t.test(wage_k ~ exposure_group, data = hl)
tt
group_means <- tapply(hl$wage_k, hl$exposure_group, mean)
group_means

deg_tab <- table(hl$exposure_group, hl$degree)
deg_tab
pt <- prop.test(deg_tab[, "1"], rowSums(deg_tab))
pt
deg_share <- deg_tab[, "1"] / rowSums(deg_tab)

p_sq3 <- ggplot(analysis, aes(exposure_group, wage_k, fill = exposure_group)) +
  geom_boxplot(width = 0.55, outlier.alpha = 0.35, color = col_ink, linewidth = 0.5) +
  stat_summary(fun = mean, geom = "point", shape = 23, size = 3.5, fill = "white", color = col_ink) +
  scale_fill_manual(values = c(col_orange, "gray75", col_blue), guide = "none") +
  scale_y_continuous(labels = dollar_format(suffix = "K")) +
  coord_cartesian(ylim = c(20, 250)) +
  annotate("label", x = 2, y = 235, size = 4.4, label.size = 0, fill = "white", color = col_ink,
           label = sprintf("Mean pay: $%.0fK (low) vs $%.0fK (high), t-test p < 0.001\nNeed a degree: %.0f%% (low) vs %.0f%% (high), prop. test p < 0.001",
                           group_means[1], group_means[2], 100 * deg_share[1], 100 * deg_share[2])) +
  labs(title = "The most AI-exposed jobs pay far more than the least exposed",
       subtitle = "Diamonds show the group mean",
       x = NULL, y = "Median annual wage") +
  theme_proj
p_sq3
save_chart(p_sq3, "06_sq3_high_vs_low.png")


# ---------------------------------------------------------------------
# B7. SQ4: DOES REAL AI USE LINE UP WITH THEORETICAL EXPOSURE?
# ---------------------------------------------------------------------
cor(analysis$lm_aioe, analysis$observed_exposure)                       # Pearson
cor(analysis$lm_aioe, analysis$observed_exposure, method = "spearman")  # rank-based

# Quadrants: "high theoretical exposure" = above the median exposure score;
# "used" = any observed AI usage at all
med_exp <- median(analysis$lm_aioe)
analysis <- analysis %>%
  mutate(quadrant = case_when(
    lm_aioe >  med_exp & any_usage == 1 ~ "Exposed and already using AI",
    lm_aioe >  med_exp & any_usage == 0 ~ "Exposed on paper only",
    lm_aioe <= med_exp & any_usage == 1 ~ "Less exposed but using AI",
    TRUE                                ~ "Less exposed, no use yet"))
quad_counts <- analysis %>% group_by(quadrant) %>%
  summarise(occupations = n(), workers_millions = sum(total_emp, na.rm = TRUE) / 1e6,
            median_wage = median(median_wage), .groups = "drop")
quad_counts

top_used <- analysis %>% arrange(desc(observed_exposure)) %>% slice(1:5)
paper_only <- analysis %>% filter(quadrant == "Exposed on paper only", lm_aioe > 1) %>% arrange(desc(total_emp)) %>% slice(1:2)
lab4 <- top_used

quad_lab <- quad_counts %>% mutate(
  x = ifelse(grepl("^Exposed", quadrant), max(analysis$lm_aioe), min(analysis$lm_aioe)),
  y = ifelse(grepl("using", quadrant), 0.885, -0.085),
  hj = ifelse(grepl("^Exposed", quadrant), 1, 0),
  text = paste0(quadrant, "\n", occupations, " jobs, ", round(workers_millions, 1), "M workers"))

p_sq4 <- ggplot(analysis, aes(lm_aioe, observed_exposure)) +
  geom_vline(xintercept = med_exp, linetype = "dashed", color = col_gray) +
  geom_hline(yintercept = 0.0005, linetype = "dashed", color = col_gray) +
  geom_point(aes(color = usage_status), alpha = 0.55, size = 2.2) +
  scale_color_manual(values = c("AI use observed" = col_blue, "No AI use observed" = col_orange)) +
  geom_text_repel(data = lab4, aes(label = title_bls), size = 3.6, color = col_ink,
                  min.segment.length = 0, box.padding = 0.45, seed = 2, max.overlaps = 20) +
  geom_text_repel(data = paper_only, aes(label = title_bls), size = 3.6, color = col_ink, nudge_y = 0.22,
                  nudge_x = -0.15, min.segment.length = 0, seed = 4) +
  geom_label(data = quad_lab, aes(x = x, y = y, label = text, hjust = hj), size = 3.9,
             label.size = 0, fill = alpha("white", 0.85), color = col_ink, inherit.aes = FALSE) +
  scale_y_continuous(labels = percent_format(accuracy = 1), breaks = seq(0, .8, .2)) +
  coord_cartesian(ylim = c(-0.11, 0.92)) +
  labs(title = "Real AI use is concentrated in a small set of exposed jobs",
       subtitle = sprintf("Correlation between theoretical exposure and observed use: r = %.2f",
                          cor(analysis$lm_aioe, analysis$observed_exposure)),
       x = "Theoretical exposure to language models (0 = average job)",
       y = "Observed AI usage (share of tasks)",
       caption = "Sources: Felten, Raj & Seamans (2023); Anthropic Economic Index (2026)") +
  theme_proj
p_sq4
save_chart(p_sq4, "07_sq4_quadrants.png", w = 11, h = 6.2)

# Logistic regression: chance an occupation shows ANY observed AI use,
# from its theoretical exposure and its (log) wage
m3 <- glm(any_usage ~ lm_aioe + log_wage, family = binomial, data = analysis)
summary(m3)
exp(coef(m3))   # odds ratios
grid <- data.frame(lm_aioe = seq(min(analysis$lm_aioe), max(analysis$lm_aioe), length.out = 200),
                   log_wage = median(analysis$log_wage))
grid$prob <- predict(m3, newdata = grid, type = "response")
p_at <- function(x) predict(m3, data.frame(lm_aioe = x, log_wage = median(analysis$log_wage)), type = "response")
c(low = p_at(quantile(analysis$lm_aioe, .1)), high = p_at(quantile(analysis$lm_aioe, .9)))

p_logit <- ggplot() +
  geom_jitter(data = analysis, aes(lm_aioe, any_usage, color = usage_status),
              height = 0.035, width = 0, alpha = 0.35, size = 1.8) +
  geom_line(data = grid, aes(lm_aioe, prob), color = col_ink, linewidth = 1.4) +
  scale_color_manual(values = c("AI use observed" = col_blue, "No AI use observed" = col_orange)) +
  scale_y_continuous(labels = percent_format(), breaks = seq(0, 1, .25)) +
  annotate("label", x = quantile(analysis$lm_aioe, .1), y = p_at(quantile(analysis$lm_aioe, .1)) + 0.12,
           label = sprintf("Low exposure (10th pct.):\n%.0f%% chance of use", 100 * p_at(quantile(analysis$lm_aioe, .1))),
           size = 3.9, label.size = 0, fill = "white", color = col_ink) +
  annotate("label", x = quantile(analysis$lm_aioe, .9), y = p_at(quantile(analysis$lm_aioe, .9)) - 0.14,
           label = sprintf("High exposure (90th pct.):\n%.0f%% chance of use", 100 * p_at(quantile(analysis$lm_aioe, .9))),
           size = 3.9, label.size = 0, fill = "white", color = col_ink) +
  labs(title = "Exposure strongly predicts whether AI use shows up at all",
       subtitle = "Logistic regression: P(any observed AI use) ~ exposure + log wage (wage held at its median)",
       x = "Theoretical exposure to language models (0 = average job)",
       y = "Chance of any observed AI use") +
  theme_proj
p_logit
save_chart(p_logit, "08_sq4_logistic.png")


# ---------------------------------------------------------------------
# B8. SQ5: DO JOBS FALL INTO NATURAL GROUPS? (k-means clustering)
# ---------------------------------------------------------------------
# Cluster on three standardized variables: theoretical exposure, observed
# usage, and log wage. The elbow plot helps pick the number of clusters.
X <- scale(analysis[, c("lm_aioe", "observed_exposure", "log_wage")])
set.seed(450)
wss <- sapply(1:8, function(k) kmeans(X, centers = k, nstart = 25, iter.max = 50)$tot.withinss)
wss
p_elbow <- ggplot(data.frame(k = 1:8, wss = wss), aes(k, wss)) +
  geom_line(color = col_blue, linewidth = 1) + geom_point(color = col_blue, size = 3) +
  scale_x_continuous(breaks = 1:8) +
  labs(title = "Elbow plot: gains level off after 4 clusters", x = "Number of clusters (k)",
       y = "Within-cluster sum of squares") + theme_proj
save_chart(p_elbow, "10_elbow.png", w = 8, h = 4.5)

set.seed(450)
km <- kmeans(X, centers = 4, nstart = 25, iter.max = 50)
analysis$cluster <- km$cluster

# Describe each cluster in plain numbers, then give it a name
cluster_profile <- analysis %>% group_by(cluster) %>%
  summarise(occupations = n(), mean_exposure = mean(lm_aioe), mean_usage = mean(observed_exposure),
            median_wage = median(median_wage), pct_degree = 100 * mean(degree),
            workers_millions = sum(total_emp, na.rm = TRUE) / 1e6, .groups = "drop")
cluster_profile

# Name clusters from their profiles: highest usage = "AI in use now", lowest
# exposure = "Hands-on", and of the other two, the higher-paid one = "professionals"
cp <- cluster_profile
name_map <- character(4)
name_map[which.max(cp$mean_usage)] <- "AI in use now"
rest <- setdiff(1:4, which.max(cp$mean_usage))
name_map[rest[which.min(cp$mean_exposure[rest])]] <- "Hands-on, low exposure"
rest2 <- setdiff(rest, rest[which.min(cp$mean_exposure[rest])])
name_map[rest2[which.max(cp$median_wage[rest2])]] <- "High-paid professionals, little use yet"
name_map[rest2[which.min(cp$median_wage[rest2])]] <- "Exposed mid-wage jobs, light use"
analysis$cluster_name <- factor(name_map[analysis$cluster],
                                levels = c("AI in use now", "High-paid professionals, little use yet",
                                           "Exposed mid-wage jobs, light use", "Hands-on, low exposure"))
cluster_profile$name <- name_map[cluster_profile$cluster]
cluster_profile

# Check with hierarchical clustering (Ward's method): how often do the two agree?
hc <- hclust(dist(X), method = "ward.D2")
analysis$hc4 <- cutree(hc, k = 4)
table(kmeans = analysis$cluster_name, hierarchical = analysis$hc4)

ex5 <- analysis %>% group_by(cluster_name) %>% arrange(desc(total_emp)) %>% slice(1:2) %>% ungroup()
p_sq5 <- ggplot(analysis, aes(lm_aioe, median_wage, color = cluster_name)) +
  geom_point(aes(size = observed_exposure), alpha = 0.6) +
  scale_size_continuous(range = c(1.5, 7), guide = "none") +
  scale_color_manual(values = c(col_blue, col_aqua, col_yellow, col_orange)) +
  geom_text_repel(data = ex5, aes(label = title_bls), size = 3.6, color = col_ink,
                  min.segment.length = 0, box.padding = 0.5, seed = 3) +
  scale_y_log10(labels = dollar_format(scale = 1/1000, suffix = "K", accuracy = 1), breaks = c(30000, 50000, 100000, 200000, 400000)) +
  labs(title = "Four kinds of jobs when it comes to AI",
       subtitle = "k-means clusters on exposure, observed use, and wage. Bigger dots = more observed AI use.",
       x = "Theoretical exposure to language models (0 = average job)",
       y = "Median annual wage (log scale)") +
  guides(color = guide_legend(nrow = 2, override.aes = list(size = 4))) +
  theme_proj
p_sq5
save_chart(p_sq5, "09_sq5_clusters.png", w = 11, h = 6.2)


# ---------------------------------------------------------------------
# B9. WHAT IT MEANS FOR WORKERS: usage by major occupation group
# ---------------------------------------------------------------------
# Employment-weighted averages, so big occupations count more
by_group <- analysis %>% group_by(major_group) %>%
  summarise(workers_millions = sum(total_emp, na.rm = TRUE) / 1e6,
            usage = weighted.mean(observed_exposure, total_emp, na.rm = TRUE),
            exposure = weighted.mean(lm_aioe, total_emp, na.rm = TRUE), .groups = "drop") %>%
  arrange(desc(usage))
by_group

by_group$highlight <- ifelse(by_group$major_group %in% c("Production", "Computer & Math", "Office & Admin"),
                             "Called out", "Other")
p_groups <- ggplot(by_group, aes(reorder(major_group, usage), usage, fill = highlight)) +
  geom_col(width = 0.72) +
  geom_text(aes(label = percent(usage, accuracy = 0.1)), hjust = -0.15, size = 3.8, color = col_ink) +
  coord_flip(clip = "off") +
  scale_fill_manual(values = c("Called out" = col_blue, "Other" = "gray75"), guide = "none") +
  scale_y_continuous(labels = percent_format(accuracy = 1), expand = expansion(mult = c(0, 0.15))) +
  labs(title = "Office, tech, and business work see the most real AI use",
       subtitle = "Average observed AI usage, weighted by number of workers",
       x = NULL, y = "Observed AI usage (share of tasks)") +
  theme_proj + theme(panel.grid.major.y = element_blank())
p_groups
save_chart(p_groups, "11_usage_by_major_group.png", w = 10, h = 7)


# ---------------------------------------------------------------------
# B10. SAVE THE MERGED, CLEANED ANALYSIS DATASET
# ---------------------------------------------------------------------
write.csv(analysis %>% select(-hc4), "Data_clean/ai_jobs_merged.csv", row.names = FALSE)
write.csv(merge_counts, "Data_clean/merge_counts.csv", row.names = FALSE)
write.csv(cluster_profile, "Data_clean/cluster_profiles.csv", row.names = FALSE)
write.csv(quad_counts, "Data_clean/quadrant_counts.csv", row.names = FALSE)
write.csv(by_group, "Data_clean/usage_by_major_group.csv", row.names = FALSE)

# =====================================================================
# END. Every chart is in Charts/ and every table is in Data_clean/.
# =====================================================================
